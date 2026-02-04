export type Letter = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J' | 'K' | 'L' | 'M' | 'N' | 'O' | 'P' | 'Q' | 'R' | 'S' | 'T' | 'U' | 'V' | 'W' | 'X' | 'Y' | 'Z' | '_';

export interface Tile {
    id: string; // Unique ID for 3D mapping
    letter: Letter;
    value: number;
}

const LETTER_DISTRIBUTION: Record<Letter, { count: number; value: number }> = {
    A: { count: 9, value: 1 },
    B: { count: 2, value: 3 },
    C: { count: 2, value: 3 },
    D: { count: 4, value: 2 },
    E: { count: 12, value: 1 },
    F: { count: 2, value: 4 },
    G: { count: 3, value: 2 },
    H: { count: 2, value: 4 },
    I: { count: 9, value: 1 },
    J: { count: 1, value: 8 },
    K: { count: 1, value: 5 },
    L: { count: 4, value: 1 },
    M: { count: 2, value: 3 },
    N: { count: 6, value: 1 },
    O: { count: 8, value: 1 },
    P: { count: 2, value: 3 },
    Q: { count: 1, value: 10 },
    R: { count: 6, value: 1 },
    S: { count: 4, value: 1 },
    T: { count: 6, value: 1 },
    U: { count: 4, value: 1 },
    V: { count: 2, value: 4 },
    W: { count: 2, value: 4 },
    X: { count: 1, value: 8 },
    Y: { count: 2, value: 4 },
    Z: { count: 1, value: 10 },
    _: { count: 2, value: 0 }, // Blanks
};

export class Deck {
    private pool: Letter[] = [];

    constructor() {
        this.reset();
    }

    reset() {
        this.pool = [];
        for (const [letter, data] of Object.entries(LETTER_DISTRIBUTION)) {
            for (let i = 0; i < data.count; i++) {
                this.pool.push(letter as Letter);
            }
        }
        this.shuffle();
    }

    shuffle() {
        for (let i = this.pool.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.pool[i], this.pool[j]] = [this.pool[j], this.pool[i]];
        }
    }

    draw(count: number): Tile[] {
        const tiles: Tile[] = [];
        for (let i = 0; i < count; i++) {
            if (this.pool.length === 0) {
                this.reset(); // Auto-refill if empty, though unlikely in a single hand
            }
            const letter = this.pool.pop()!;
            tiles.push({
                id: crypto.randomUUID(),
                letter,
                value: LETTER_DISTRIBUTION[letter].value,
            });
        }
        return tiles;
    }
}
