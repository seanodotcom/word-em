import type { Tile } from './Deck';

export class WordScorer {
    // Checks if a word is valid (stubbed for now)
    static async validateWord(word: string): Promise<boolean> {
        // TODO: Connect to a real dictionary API or load a large word list
        // For prototype, we accept all words > 2 letters
        return word.length >= 2;
    }

    static calculateScore(tiles: Tile[]): number {
        let score = 0;
        for (const tile of tiles) {
            score += tile.value;
        }
        // TODO: Add multipliers (Double Word Score etc. if we have board slots, 
        // but Texas Word 'em usually implies just the dice values unless there's a board?)
        // User said: "Point values for letters will follow the standard Scrabble scoring."
        // Doesn't mention board multipliers, just "highest-scoring word".
        // We might add length bonuses? (e.g. Bingo 7 letters +50).
        if (tiles.length >= 7) {
            score += 50; // Bingo
        }
        return score;
    }
}
