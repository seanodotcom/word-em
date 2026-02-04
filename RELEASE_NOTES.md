# Texas Word 'em - v0.1 Release Notes

**Version 0.1.0** marks the first playable alpha release of Texas Word 'em.

## 🚀 Enhancements
-   **3D Table Environment**: Full 3D rendering with wood-grain dice and green felt table.
-   **Game Logic**: Implemented Texas Hold'em betting phases (Ante, Flop, Turn/River, Betting Rounds).
-   **Physics Engine**: Integrated `cannon-es` for 3D Rolling physics.
-   **Smart Animation**: 
    -   Dice follow a "Dogleg" L-Shape path to avoid obstacles.
    -   **Solid Slide**: Physics-based movement allows dice to bounce/slide off each other while remaining flat (Locked Rotation).
-   **User Interface**: 
    -   3D-only interactions (removed 2D text debug).
    -   HUD with Pot, Phase, and Action Buttons (Check, Bet, Fold).

## 🐛 Known Issues
-   **Collision Jitter**: Dice may still occasionally "pass through" or clip if the velocity is too high or physics tick lags, though "Solid Slide" mitigates this significantly.
-   **AI**: Bot players are placeholders (fold/check logic only).
-   **Multiplayer**: Not yet implemented.

## 🔮 Next Steps
-   Multiplayer integration (Peer.js).
-   Scrabble word scoring logic.
-   Refined betting AI.
