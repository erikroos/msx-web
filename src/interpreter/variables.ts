import { typeMismatch } from './errors';

export class Variables {
  private readonly values = new Map<string, number | string>();

  private normalize(name: string): { key: string; isString: boolean } {
    const upper = name.toUpperCase();
    const lastChar = upper.charAt(upper.length - 1);
    if (lastChar === '$') {
      return { key: upper, isString: true };
    }
    if (lastChar === '%' || lastChar === '!' || lastChar === '#') {
      return { key: upper.slice(0, -1), isString: false };
    }
    return { key: upper, isString: false };
  }

  set(name: string, value: number | string): void {
    const { key, isString } = this.normalize(name);
    const valueIsString = typeof value === 'string';
    if (isString !== valueIsString) {
      throw typeMismatch();
    }
    this.values.set(key, value);
  }

  get(name: string): number | string {
    const { key, isString } = this.normalize(name);
    const stored = this.values.get(key);
    if (stored !== undefined) return stored;
    return isString ? '' : 0;
  }

  snapshot(): Record<string, number | string> {
    return Object.fromEntries(this.values);
  }

  clear(): void {
    this.values.clear();
  }
}
