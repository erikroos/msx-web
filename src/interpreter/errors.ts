export const ERROR_SYNTAX = 'Syntax error';
export const ERROR_TYPE_MISMATCH = 'Type mismatch';
export const ERROR_DIVISION_BY_ZERO = 'Division by 0';
export const ERROR_ILLEGAL_FUNCTION_CALL = 'Illegal function call';
export const ERROR_NEXT_WITHOUT_FOR = 'NEXT without FOR';
export const ERROR_RETURN_WITHOUT_GOSUB = 'RETURN without GOSUB';
export const ERROR_UNDEFINED_LINE_NUMBER = 'Undefined line number';
export const ERROR_OUT_OF_MEMORY = 'Out of memory';
export const ERROR_STRING_TOO_LONG = 'String too long';
export const ERROR_BREAK = 'Break';
export const ERROR_OUT_OF_DATA = 'Out of DATA';
export const ERROR_DEVICE_IO = 'Device I/O error';
export const ERROR_SUBSCRIPT_OUT_OF_RANGE = 'Subscript out of range';
export const ERROR_REDIMENSIONED_ARRAY = 'Redimensioned array';
export const ERROR_OVERFLOW = 'Overflow';
export const REDO_FROM_START = '?Redo from start';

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
export const nextWithoutFor = (): MsxError => new MsxError(ERROR_NEXT_WITHOUT_FOR);
export const returnWithoutGosub = (): MsxError => new MsxError(ERROR_RETURN_WITHOUT_GOSUB);
export const undefinedLineNumber = (): MsxError => new MsxError(ERROR_UNDEFINED_LINE_NUMBER);
export const outOfMemory = (): MsxError => new MsxError(ERROR_OUT_OF_MEMORY);
export const stringTooLong = (): MsxError => new MsxError(ERROR_STRING_TOO_LONG);
export const breakError = (): MsxError => new MsxError(ERROR_BREAK);
export const cantContinue = (): MsxError => new MsxError("Can't continue");
export const outOfData = (): MsxError => new MsxError(ERROR_OUT_OF_DATA);
export const deviceIoError = (): MsxError => new MsxError(ERROR_DEVICE_IO);
export const subscriptOutOfRange = (): MsxError => new MsxError(ERROR_SUBSCRIPT_OUT_OF_RANGE);
export const redimensionedArray = (): MsxError => new MsxError(ERROR_REDIMENSIONED_ARRAY);
export const overflow = (): MsxError => new MsxError(ERROR_OVERFLOW);
