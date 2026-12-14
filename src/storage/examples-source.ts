// Voorbeeld-listings (slice 7 / US-011). Read-only laag naast de TapeStore.
// Zie ADR-0010 voor de composite-architectuur.

export interface ExampleProgram {
  name: string;
  source: string;
  bron: string;
  licentie: string;
}

export interface ExampleProgramsSource {
  list(): ExampleProgram[];
  get(name: string): ExampleProgram | null;
}

const HELLO: ExampleProgram = {
  name: 'HELLO',
  source: '10 PRINT "HELLO, WORLD!"',
  bron: 'eigen werk',
  licentie: 'public domain',
};

const COUNT: ExampleProgram = {
  name: 'COUNT',
  source: ['10 FOR I=1 TO 10', '20 PRINT I', '30 NEXT'].join('\n'),
  bron: 'eigen werk',
  licentie: 'public domain',
};

const GUESS: ExampleProgram = {
  name: 'GUESS',
  source: [
    '10 RANDOMIZE',
    '20 N = INT(RND(1) * 100) + 1',
    '30 PRINT "RAAD EEN GETAL TUSSEN 1 EN 100."',
    '40 INPUT "JOUW GOK";G',
    '50 IF G = N THEN PRINT "GOED!" : END',
    '60 IF G < N THEN PRINT "HOGER"',
    '70 IF G > N THEN PRINT "LAGER"',
    '80 GOTO 40',
  ].join('\n'),
  bron: 'eigen werk',
  licentie: 'public domain',
};

const ENTRIES: readonly ExampleProgram[] = Object.freeze([HELLO, COUNT, GUESS]);

export class BuiltinExamplesSource implements ExampleProgramsSource {
  list(): ExampleProgram[] {
    return [...ENTRIES];
  }
  get(name: string): ExampleProgram | null {
    const upper = name.toUpperCase();
    return ENTRIES.find((e) => e.name === upper) ?? null;
  }
}
