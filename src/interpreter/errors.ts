export const ERROR_SYNTAX = 'Syntax error';
export const ERROR_TYPE_MISMATCH = 'Type mismatch';
export const ERROR_DIVISION_BY_ZERO = 'Division by 0';
export const ERROR_ILLEGAL_FUNCTION_CALL = 'Illegal function call';

export class MsxError extends Error {
  readonly msxMessage: string;

  constructor(message: string) {
    super(message);
    this.msxMessage = message;
    this.name = 'MsxError';
  }
}

export const syntaxError = (): MsxError => new MsxError(ERROR_SYNTAX);
export const typeMismatch = (): MsxError => new MsxError(ERROR_TYPE_MISMATCH);
export const divisionByZero = (): MsxError => new MsxError(ERROR_DIVISION_BY_ZERO);
export const illegalFunctionCall = (): MsxError => new MsxError(ERROR_ILLEGAL_FUNCTION_CALL);
