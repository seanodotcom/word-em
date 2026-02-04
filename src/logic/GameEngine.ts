import { Deck } from './Deck';
import type { Tile } from './Deck';

export type GamePhase = 'SETUP' | 'ANTE' | 'HOLE_DEAL' | 'BET_1' | 'FLOP' | 'BET_2' | 'TURN_RIVER' | 'BET_3' | 'SHOWDOWN' | 'GAME_OVER';

export interface Player {
    id: string;
    name: string;
    chips: number;
    hand: Tile[]; // 3 Hole dice
    isFolded: boolean;
    currentBet: number;
    isBot: boolean;
}

export class GameEngine {
    deck: Deck;
    players: Player[];
    communityCards: Tile[];
    pot: number;
    currentPhase: GamePhase;
    activePlayerIndex: number;
    dealerIndex: number;
    currentBet: number; // The amount to call
    minBet: number = 10;

    constructor() {
        this.deck = new Deck();
        this.players = [];
        this.communityCards = [];
        this.pot = 0;
        this.currentPhase = 'SETUP';
        this.activePlayerIndex = 0;
        this.dealerIndex = 0;
        this.currentBet = 0;
    }

    addPlayer(name: string, isBot: boolean = false) {
        this.players.push({
            id: crypto.randomUUID(),
            name,
            chips: 50,
            hand: [],
            isFolded: false,
            currentBet: 0,
            isBot
        });
    }

    initialize() {
        // Start game
        this.currentPhase = 'ANTE';
        this.startRound();
    }

    startRound() {
        // Reset Round State
        this.deck.reset();
        this.communityCards = [];
        this.pot = 0;
        this.currentBet = 0;
        this.activePlayerIndex = (this.dealerIndex + 1) % this.players.length; // Start left of dealer? Or SB/BB logic? Simplifying to Ante for now.

        // Ante
        this.players.forEach(p => {
            if (p.chips > 0) {
                p.chips -= 1;
                this.pot += 1;
            }
            p.hand = [];
            p.isFolded = false;
            p.currentBet = 0;
        });

        // Deal Community (Flop) - 3 Dice
        this.currentPhase = 'FLOP';
        const flop = this.deck.draw(3);
        this.communityCards.push(...flop);
        console.log('[GameEngine] Flop:', flop);

        // Deal Hole (Player) - 3 Dice
        this.currentPhase = 'HOLE_DEAL';
        this.players.forEach(p => {
            p.hand = this.deck.draw(3);
            console.log(`[GameEngine] Dealt to ${p.name}:`, p.hand);
        });

        // Move to First Betting Round
        this.currentPhase = 'BET_1';
        this.currentBet = 0;
    }

    advancePhase() {
        switch (this.currentPhase) {
            case 'BET_1': {
                this.currentPhase = 'TURN_RIVER'; // Skip Flop deal since it's done at start
                const turnRiver = this.deck.draw(2);
                this.communityCards.push(...turnRiver);
                console.log('[GameEngine] Turn/River:', turnRiver);
                this.currentPhase = 'BET_2';
                this.currentBet = 0;
                break;
            }
            case 'BET_2': {
                // Already dealt Turn/River in previous step.
                // Just move to Showdown or final betting round?
                // Plan says: Turn & River -> Bet 3 -> Showdown for 3rd step?
                // Logic above went BET_1 -> TurnRiver -> BET_2.
                // So BET_2 is the FINAL betting round after the river.

                this.currentPhase = 'SHOWDOWN';
                // TODO: Calculate winner
                break;
            }
            case 'BET_3':
                // Deprecated phase if we merged Turn/River
                this.currentPhase = 'SHOWDOWN';
                break;
        }
    }
}
