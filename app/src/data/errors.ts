const MESSAGES: Record<string, string> = {
  SPENDING_ALREADY_EXISTS: 'Ya existe un destino de gastos activo.',
  CANNOT_ARCHIVE_SPENDING: 'El destino de gastos no se puede archivar.',
  DESTINATION_HAS_BALANCE: 'El destino tiene saldo. Déjalo en 0 antes de archivarlo.',
  NEGATIVE_AMOUNT: 'El importe no puede ser negativo.',
  MISSING_DESTINATIONS: 'Hacen falta un destino de gastos y uno de ahorro activos.',
};

export const errorMessage = (error: unknown): string =>
  error instanceof Error ? (MESSAGES[error.message] ?? 'Ha ocurrido un error inesperado.') : 'Ha ocurrido un error inesperado.';
