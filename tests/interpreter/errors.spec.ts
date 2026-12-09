import { describe, expect, it } from 'vitest';
import {
  ERROR_DIVISION_BY_ZERO,
  ERROR_ILLEGAL_FUNCTION_CALL,
  ERROR_SYNTAX,
  ERROR_TYPE_MISMATCH,
  MsxError,
  divisionByZero,
  illegalFunctionCall,
  syntaxError,
  typeMismatch,
} from '../../src/interpreter/errors';

describe('errors (bijlage B)', () => {
  it('error-strings exact', () => {
    expect(ERROR_SYNTAX).toBe('Syntax error');
    expect(ERROR_TYPE_MISMATCH).toBe('Type mismatch');
    expect(ERROR_DIVISION_BY_ZERO).toBe('Division by 0');
    expect(ERROR_ILLEGAL_FUNCTION_CALL).toBe('Illegal function call');
  });

  it('factories produceren MsxError met msxMessage', () => {
    expect(syntaxError()).toBeInstanceOf(MsxError);
    expect(syntaxError().msxMessage).toBe('Syntax error');
    expect(typeMismatch().msxMessage).toBe('Type mismatch');
    expect(divisionByZero().msxMessage).toBe('Division by 0');
    expect(illegalFunctionCall().msxMessage).toBe('Illegal function call');
  });
});
