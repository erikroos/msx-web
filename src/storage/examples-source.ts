// Voorbeeld-listings (slice 7 / US-011). Read-only laag naast de TapeStore.
// Zie ADR-0010 voor de composite-architectuur.

import msxgptSource from './examples/msxgpt.bas?raw';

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
    '10 N = INT(RND(1) * 100) + 1',
    '20 PRINT "RAAD EEN GETAL TUSSEN 1 EN 100."',
    '30 INPUT "JOUW GOK";G',
    '40 IF G = N THEN PRINT "GOED!" : END',
    '50 IF G < N THEN PRINT "HOGER"',
    '60 IF G > N THEN PRINT "LAGER"',
    '70 GOTO 30',
  ].join('\n'),
  bron: 'eigen werk',
  licentie: 'public domain',
};

// RACE (slice 8 / US-014) — demonstreert SCREEN 2 + INKEY$.
// Twee balken rennen van links naar rechts; druk Z om speler-1 te versnellen,
// M voor speler-2. Eerste bij x >= 240 wint. Wait-loop (regel 140) regelt
// tempo MSX-authentiek (geen scheduler-hack, zie slice-doc 08 aanname 9).
const RACE: ExampleProgram = {
  name: 'RACE',
  source: [
    '10 SCREEN 2',
    '20 A = 10 : B = 10',
    '30 K$ = INKEY$',
    '40 A = A + INT(RND(1) * 2)',
    '50 B = B + INT(RND(1) * 2)',
    '60 IF K$ = "Z" THEN A = A + 2',
    '70 IF K$ = "M" THEN B = B + 2',
    '80 LINE (0, 75)-(255, 85), 4, BF',
    '90 LINE (0, 95)-(255, 105), 4, BF',
    '100 LINE (A, 78)-(A + 10, 82), 11, BF',
    '110 LINE (B, 98)-(B + 10, 102), 8, BF',
    '120 IF A >= 240 THEN W = 1 : GOTO 200',
    '130 IF B >= 240 THEN W = 2 : GOTO 200',
    '140 FOR J = 1 TO 2000 : NEXT J',
    '150 GOTO 30',
    '200 SCREEN 0',
    '210 PRINT "PLAYER ";W;" WINS!"',
    '220 END',
  ].join('\n'),
  bron: 'eigen werk',
  licentie: 'public domain',
};

// BOUNCE (slice 9 / US-015) — demonstreert sprites + SCREEN 2.
// Een 8×8 rond blokje (CHR$(60)+CHR$(126)+4×CHR$(255)+CHR$(126)+CHR$(60))
// bouncet tegen de vier randen; stopt na 30 bounces.
const BOUNCE: ExampleProgram = {
  name: 'BOUNCE',
  source: [
    '10 SCREEN 2',
    '20 SPRITE$(0) = CHR$(60)+CHR$(126)+CHR$(255)+CHR$(255)+CHR$(255)+CHR$(255)+CHR$(126)+CHR$(60)',
    '30 X = 0 : Y = 90 : DX = 3 : DY = 2 : N = 0',
    '40 PUT SPRITE 0, (X, Y), 15, 0',
    '50 FOR J = 1 TO 500 : NEXT J',
    '60 X = X + DX',
    '70 Y = Y + DY',
    '80 IF X >= 248 OR X <= 0 THEN DX = -DX : N = N + 1',
    '90 IF Y >= 184 OR Y <= 0 THEN DY = -DY : N = N + 1',
    '100 IF N < 30 THEN GOTO 40',
    '110 SCREEN 0',
    '120 PRINT "BOUNCE DONE: ";N;" HITS"',
    '130 END',
  ].join('\n'),
  bron: 'eigen werk',
  licentie: 'public domain',
};

// CAVIA (slice 11) — Caviarace-licht, eigen-werk kansspel geïnspireerd op (maar
// géén transcriptie van) de beschermde Kluwer-1986-listing. Drie cavia's racen
// naar de finish, obstakels (groen eten-blok op elke baan) vertragen een cavia
// die erop belandt. Speler voorspelt vooraf de winnaar en plaatst een inzet;
// winst = +2×inzet, verlies = −inzet. Game over bij saldo 0.
const CAVIA: ExampleProgram = {
  name: 'CAVIA',
  source: [
    '10 SCREEN 0',
    '20 S = 100',
    '30 PRINT "CAVIA RACE"',
    '100 PRINT "SALDO: ";S',
    '110 INPUT "WELKE CAVIA (1-3)";K',
    '120 IF K < 1 OR K > 3 THEN PRINT "ONGELDIG" : GOTO 110',
    '130 INPUT "INZET";I',
    '140 IF I < 1 OR I > S THEN PRINT "ONGELDIG" : GOTO 130',
    '200 SCREEN 2',
    '210 SPRITE$(0) = CHR$(60)+CHR$(126)+CHR$(255)+CHR$(255)+CHR$(255)+CHR$(255)+CHR$(126)+CHR$(60)',
    '220 F1 = INT(RND(1) * 100) + 80',
    '230 F2 = INT(RND(1) * 100) + 80',
    '240 F3 = INT(RND(1) * 100) + 80',
    '250 LINE (F1, 60)-(F1 + 7, 67), 3, BF',
    '260 LINE (F2, 90)-(F2 + 7, 97), 3, BF',
    '270 LINE (F3, 120)-(F3 + 7, 127), 3, BF',
    '280 LINE (240, 50)-(240, 130), 7',
    '300 X1 = 8 : X2 = 8 : X3 = 8',
    '400 PUT SPRITE 0, (X1, 60), 15, 0',
    '410 PUT SPRITE 1, (X2, 90), 8, 0',
    '420 PUT SPRITE 2, (X3, 120), 11, 0',
    '430 FOR J = 1 TO 2000 : NEXT J',
    '440 S1 = INT(RND(1) * 4)',
    '450 S2 = INT(RND(1) * 4)',
    '460 S3 = INT(RND(1) * 4)',
    '470 IF ABS(X1 - F1) < 6 THEN S1 = 1',
    '480 IF ABS(X2 - F2) < 6 THEN S2 = 1',
    '490 IF ABS(X3 - F3) < 6 THEN S3 = 1',
    '500 X1 = X1 + S1',
    '510 X2 = X2 + S2',
    '520 X3 = X3 + S3',
    '600 IF X1 >= 240 AND X2 >= 240 AND X3 >= 240 THEN W = INT(RND(1)*3)+1 : GOTO 700',
    '610 IF X1 >= 240 AND X2 >= 240 THEN W = INT(RND(1)*2)+1 : GOTO 700',
    '620 IF X1 >= 240 AND X3 >= 240 THEN W = INT(RND(1)*2)*2+1 : GOTO 700',
    '630 IF X2 >= 240 AND X3 >= 240 THEN W = INT(RND(1)*2)+2 : GOTO 700',
    '640 IF X1 >= 240 THEN W = 1 : GOTO 700',
    '650 IF X2 >= 240 THEN W = 2 : GOTO 700',
    '660 IF X3 >= 240 THEN W = 3 : GOTO 700',
    '670 GOTO 400',
    '700 SCREEN 0',
    '710 PRINT "WINNAAR: ";W',
    '720 IF W = K THEN S = S + I * 2 : GOTO 740',
    '730 S = S - I',
    '740 PRINT "SALDO: ";S',
    '750 IF S <= 0 THEN PRINT "GAME OVER" : END',
    '760 INPUT "NOG EEN RACE (J/N)";A$',
    '770 IF A$ = "J" OR A$ = "j" THEN GOTO 100',
    '780 END',
  ].join('\n'),
  bron: 'eigen werk',
  licentie: 'public domain',
};

// MSXGPT (slice 14) — een kleine GPT in BASIC; de listing staat in een eigen .bas-bestand.
const MSXGPT: ExampleProgram = {
  name: 'MSXGPT',
  source: msxgptSource.replace(/\n+$/, ''),
  bron: 'eigen werk',
  licentie: 'public domain',
};

const ENTRIES: readonly ExampleProgram[] = Object.freeze([
  HELLO,
  COUNT,
  GUESS,
  RACE,
  BOUNCE,
  CAVIA,
  MSXGPT,
]);

export class BuiltinExamplesSource implements ExampleProgramsSource {
  list(): ExampleProgram[] {
    return [...ENTRIES];
  }
  get(name: string): ExampleProgram | null {
    const upper = name.toUpperCase();
    return ENTRIES.find((e) => e.name === upper) ?? null;
  }
}
