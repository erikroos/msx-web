import { describe, expect, it } from 'vitest';
import {
  ERROR_BREAK,
  ERROR_DIVISION_BY_ZERO,
  ERROR_ILLEGAL_FUNCTION_CALL,
  ERROR_NEXT_WITHOUT_FOR,
  ERROR_OUT_OF_MEMORY,
  ERROR_RETURN_WITHOUT_GOSUB,
  ERROR_STRING_TOO_LONG,
  ERROR_SYNTAX,
  ERROR_TYPE_MISMATCH,
  ERROR_UNDEFINED_LINE_NUMBER,
  MsxError,
  breakError,
  divisionByZero,
  illegalFunctionCall,
  nextWithoutFor,
  outOfMemory,
  returnWithoutGosub,
  stringTooLong,
  syntaxError,
  typeMismatch,
  undefinedLineNumber,
} from '../../src/interpreter/errors';

describe('errors (bijlage B)', () => {
  it('error-strings exact (slice 1/2)', () => {
    expect(ERROR_SYNTAX).toBe('Syntax error');
    expect(ERROR_TYPE_MISMATCH).toBe('Type mismatch');
    expect(ERROR_DIVISION_BY_ZERO).toBe('Division by 0');
    expect(ERROR_ILLEGAL_FUNCTION_CALL).toBe('Illegal function call');
  });

  it('error-strings exact (slice 3)', () => {
    expect(ERROR_NEXT_WITHOUT_FOR).toBe('NEXT without FOR');
    expect(ERROR_RETURN_WITHOUT_GOSUB).toBe('RETURN without GOSUB');
    expect(ERROR_UNDEFINED_LINE_NUMBER).toBe('Undefined line number');
    expect(ERROR_OUT_OF_MEMORY).toBe('Out of memory');
    expect(ERROR_STRING_TOO_LONG).toBe('String too long');
    expect(ERROR_BREAK).toBe('Break');
  });

  it('factories produceren MsxError met msxMessage (slice 1/2)', () => {
    expect(syntaxError()).toBeInstanceOf(MsxError);
    expect(syntaxError().msxMessage).toBe('Syntax error');
    expect(typeMismatch().msxMessage).toBe('Type mismatch');
    expect(divisionByZero().msxMessage).toBe('Division by 0');
    expect(illegalFunctionCall().msxMessage).toBe('Illegal function call');
  });

  it('factories produceren MsxError met msxMessage (slice 3)', () => {
    expect(nextWithoutFor()).toBeInstanceOf(MsxError);
    expect(nextWithoutFor().msxMessage).toBe('NEXT without FOR');
    expect(returnWithoutGosub().msxMessage).toBe('RETURN without GOSUB');
    expect(undefinedLineNumber().msxMessage).toBe('Undefined line number');
    expect(outOfMemory().msxMessage).toBe('Out of memory');
    expect(stringTooLong().msxMessage).toBe('String too long');
    expect(breakError().msxMessage).toBe('Break');
  });
});
