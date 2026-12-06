import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { useRevalidator } from 'react-router-dom';
import { errorMessage } from '../data/errors';
import { importBankMovements } from '../data/mutations';
import { mutate } from '../data/store';
import { readXlsxRows } from '../data/xlsx';
import { destinationBalance } from '../domain/balances';
import { classifyMovement, type ProposedKind } from '../domain/bankClassify';
import { fingerprint } from '../domain/bankImport';
import { formatEuros } from '../domain/money';
import { buildImportPlan } from '../domain/importPlan';
import { parseSantanderStatement, type BankMovement } from '../domain/santanderStatement';
import { useRootData } from './root';

const SANTANDER_HELP = 'https://www.bancosantander.es/faqs/particulares/operativa-banca-digital/como-consultar-descargar-movimientos-cuenta';

const KIND_LABELS: Record<ProposedKind, string> = {
  EXPENSE: 'Gasto',
  INCOME: 'Ingreso',
  TO_SAVINGS: 'A Ahorro',
  FROM_SAVINGS: 'Desde Ahorro',
};

const FILE_ERRORS = {
  NOT_SANTANDER: 'no parece un extracto de Santander',
  INVALID_ROW: 'tiene filas que no se pueden leer',
  NOT_XLSX: 'no se puede abrir como Excel (.xlsx)',
};

interface Loaded {
  batches: BankMovement[][];
  holder: string | undefined;
}

const shortDate = (date: string): string => `${date.slice(8)}/${date.slice(5, 7)}/${date.slice(2, 4)}`;

const SANTANDER_STEPS = [
  'Abre la app de Santander y entra en tu cuenta.',
  'Filtra los movimientos por fechas con la lupa.',
  'Pulsa la flecha de descarga y elige Excel.',
  'Cuando salga el menú de compartir, guárdalo (por ejemplo en Descargas) y vuelve aquí.',
];

const BankHelp = () => (
  <Stack spacing={1}>
    <Accordion disableGutters elevation={0} sx={{ borderRadius: '20px', '&::before': { display: 'none' } }}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography sx={{ fontWeight: 700 }}>Santander: cómo descargar el extracto</Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={1}>
          {SANTANDER_STEPS.map((step, index) => (
            <Typography key={step} variant="body2">
              {index + 1}. {step}
            </Typography>
          ))}
          <Button
            component="a"
            href={SANTANDER_HELP}
            target="_blank"
            rel="noopener noreferrer"
            size="small"
            endIcon={<OpenInNewIcon />}
            sx={{ alignSelf: 'flex-start' }}
          >
            Ayuda oficial de Santander
          </Button>
        </Stack>
      </AccordionDetails>
    </Accordion>
    <Typography variant="body2" sx={{ color: 'text.secondary', px: 1 }}>
      Otros bancos: próximamente. Hace falta un extracto de ejemplo de cada uno.
    </Typography>
  </Stack>
);

export const ImportScreen = () => {
  const { data } = useRootData();
  const revalidator = useRevalidator();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [kinds, setKinds] = useState<Record<string, ProposedKind>>({});
  const [mergeOff, setMergeOff] = useState<string[]>([]);
  const [seedOpening, setSeedOpening] = useState(true);
  const [acceptGap, setAcceptGap] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [done, setDone] = useState<string | null>(null);

  const choose = async (files: FileList | null) => {
    if (!files || files.length === 0) {
      return;
    }
    const found: string[] = [];
    const batches: BankMovement[][] = [];
    let holder: string | undefined;
    for (const file of Array.from(files)) {
      const rows = await readXlsxRows(new Uint8Array(await file.arrayBuffer()));
      const result = parseSantanderStatement(rows ?? []);
      if (rows === null) {
        found.push(`${file.name}: ${FILE_ERRORS.NOT_XLSX}`);
      } else if (!result.ok) {
        found.push(`${file.name}: ${FILE_ERRORS[result.error]}`);
      } else {
        batches.push(result.movements);
        holder ??= result.holder;
      }
    }
    setDone(null);
    setProblems(found);
    setKinds({});
    setMergeOff([]);
    setAcceptGap(false);
    // One bad file rejects the whole batch: nothing is imported from a half-read set.
    setLoaded(found.length === 0 ? { batches, holder } : null);
  };

  const plan = loaded ? buildImportPlan(loaded.batches, loaded.holder, data) : null;
  const create = plan
    ? [
        ...plan.create.map((item) => ({ ...item, kind: kinds[fingerprint(item.movement)] ?? item.kind })),
        ...plan.merge
          .filter((pair) => mergeOff.includes(pair.transactionId))
          .map((pair) => ({ movement: pair.movement, kind: kinds[fingerprint(pair.movement)] ?? classifyMovement(pair.movement, loaded?.holder) })),
      ]
    : [];
  const merge = plan ? plan.merge.filter((pair) => !mergeOff.includes(pair.transactionId)) : [];
  const setOpeningCents = plan && plan.firstImport && seedOpening ? plan.openingCents : undefined;

  const simulate = () => {
    try {
      return { next: importBankMovements(data, { create, merge, setOpeningCents }), error: undefined };
    } catch (error) {
      return { next: undefined, error: errorMessage(error) };
    }
  };
  const simulation = plan ? simulate() : null;
  // The destination has to come from the simulated data: seeding the opening balance changes it.
  const spending = simulation?.next?.destinations.find((destination) => destination.kind === 'SPENDING' && !destination.archived);
  const appBalance = simulation?.next && spending ? destinationBalance(spending, simulation.next.transactions) : undefined;
  const matches = plan !== null && appBalance !== undefined && appBalance === plan.lastBalanceCents;

  const nothingToDo = create.length === 0 && merge.length === 0;
  const blocked = plan !== null && (plan.blockedMonths.length > 0 || (plan.chainBreaks.length > 0 && !acceptGap) || simulation?.error !== undefined);

  const confirm = async () => {
    try {
      await mutate((current) => importBankMovements(current, { create, merge, setOpeningCents }));
      revalidator.revalidate();
      setDone(`Importados ${create.length} movimientos${merge.length > 0 ? ` y fusionados ${merge.length} con los que ya tenías` : ''}.`);
      setLoaded(null);
    } catch (error) {
      setProblems([errorMessage(error)]);
    }
  };

  return (
    <Stack spacing={3}>
      <Typography variant="h5">Importar del banco</Typography>

      {done ? <Alert severity="success">{done}</Alert> : null}
      {problems.map((problem) => (
        <Alert key={problem} severity="error">
          {problem}. No se ha importado nada.
        </Alert>
      ))}

      {plan === null ? (
        <>
          <Typography sx={{ color: 'text.secondary' }}>
            Elige uno o varios extractos en Excel. Puedes volver a importar el mismo sin miedo: lo que ya está no se repite.
          </Typography>
          <Button
            component="label"
            variant="contained"
            size="large"
            startIcon={<FileUploadOutlinedIcon />}
            sx={{ alignSelf: 'flex-start' }}
          >
            Elegir ficheros
            <input
              hidden
              multiple
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(event) => {
                void choose(event.target.files);
                event.target.value = '';
              }}
            />
          </Button>
          <BankHelp />
        </>
      ) : (
        <>
          <Box>
            <Typography sx={{ fontWeight: 700 }}>
              {create.length} nuevos · {merge.length} fusionados · {plan.duplicates.length} ya estaban
            </Typography>
            {plan.firstImport && plan.openingCents !== undefined ? (
              <FormControlLabel
                control={<Switch checked={seedOpening} onChange={(event) => setSeedOpening(event.target.checked)} />}
                label={`Empezar con el saldo del banco antes del primer movimiento (${formatEuros(plan.openingCents)})`}
              />
            ) : null}
          </Box>

          {plan.blockedMonths.length > 0 ? (
            <Alert severity="error">Hay meses ya cerrados ({plan.blockedMonths.join(', ')}). Reábrelos antes de importar.</Alert>
          ) : null}
          {simulation?.error ? <Alert severity="error">{simulation.error}</Alert> : null}
          {plan.chainBreaks.length > 0 ? (
            <Alert severity="warning">
              <Typography variant="body2">
                Los saldos no cuadran cerca del {plan.chainBreakDates.map(shortDate).join(', ')}: probablemente falta algún fichero.
              </Typography>
              <FormControlLabel
                control={<Checkbox checked={acceptGap} onChange={(event) => setAcceptGap(event.target.checked)} />}
                label="Importar igualmente"
              />
            </Alert>
          ) : null}
          {appBalance !== undefined && plan.lastBalanceCents !== undefined ? (
            <Alert severity={matches ? 'success' : 'warning'}>
              {matches
                ? `Después de importar, Gastos sería ${formatEuros(appBalance)}, igual que el banco.`
                : `Después de importar, Gastos sería ${formatEuros(appBalance)} y el banco dice ${formatEuros(plan.lastBalanceCents)}. Suele ser por movimientos apuntados a mano que no están en el banco.`}
            </Alert>
          ) : null}

          {plan.merge.length > 0 ? (
            <Box>
              <Typography variant="h6">Ya los habías apuntado</Typography>
              {plan.merge.map((pair) => (
                <FormControlLabel
                  key={pair.transactionId}
                  control={
                    <Checkbox
                      checked={!mergeOff.includes(pair.transactionId)}
                      onChange={(event) =>
                        setMergeOff(event.target.checked ? mergeOff.filter((id) => id !== pair.transactionId) : [...mergeOff, pair.transactionId])
                      }
                    />
                  }
                  label={`${shortDate(pair.movement.date)} · ${formatEuros(pair.movement.amountCents)} · ${pair.movement.concept}`}
                  sx={{ display: 'flex', alignItems: 'flex-start' }}
                />
              ))}
            </Box>
          ) : null}

          {plan.unmatchedManual.length > 0 ? (
            <Alert severity="info">
              {plan.unmatchedManual.length === 1
                ? '1 movimiento que apuntaste a mano no está en el banco.'
                : `${plan.unmatchedManual.length} movimientos que apuntaste a mano no están en el banco.`}{' '}
              No se tocan; revísalos en Movimientos. Si fue en efectivo, márcalo como "fuera de la cuenta".
            </Alert>
          ) : null}

          <Box>
            <Typography variant="h6" sx={{ mb: 1 }}>
              Nuevos movimientos
            </Typography>
            {create.map((item) => (
              <Stack key={fingerprint(item.movement)} direction="row" spacing={1.5} sx={{ alignItems: 'center', py: 0.75 }}>
                <Typography variant="body2" sx={{ color: 'text.secondary', minWidth: 62 }}>
                  {shortDate(item.movement.date)}
                </Typography>
                <Typography noWrap variant="body2" sx={{ flex: 1, minWidth: 0 }}>
                  {item.movement.concept}
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 700, minWidth: 76, textAlign: 'right' }}>
                  {formatEuros(item.movement.amountCents)}
                </Typography>
                <TextField
                  select
                  variant="standard"
                  value={item.kind}
                  onChange={(event) => setKinds({ ...kinds, [fingerprint(item.movement)]: event.target.value as ProposedKind })}
                  slotProps={{ select: { native: true }, htmlInput: { 'aria-label': 'Tipo de movimiento' } }}
                  sx={{ minWidth: 104 }}
                >
                  {Object.entries(KIND_LABELS).map(([kind, label]) => (
                    <option key={kind} value={kind}>
                      {label}
                    </option>
                  ))}
                </TextField>
              </Stack>
            ))}
          </Box>

          <Stack direction="row" spacing={1.5}>
            <Button variant="contained" size="large" disabled={blocked || nothingToDo} onClick={() => void confirm()}>
              Importar
            </Button>
            <Button color="inherit" size="large" onClick={() => setLoaded(null)}>
              Cancelar
            </Button>
          </Stack>
        </>
      )}
    </Stack>
  );
};
