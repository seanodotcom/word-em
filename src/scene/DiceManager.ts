import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import type { Tile } from '../logic/Deck';

export class DiceManager {
    scene: THREE.Scene;
    world: CANNON.World;
    diceMeshes: THREE.Mesh[] = [];
    diceBodies: CANNON.Body[] = [];

    defaultMaterial: CANNON.Material;

    constructor(scene: THREE.Scene, world: CANNON.World) {
        this.scene = scene;
        this.world = world;
        this.defaultMaterial = new CANNON.Material({ friction: 0.1, restitution: 0.5 });
    }

    getDiceTextureURL(letter: string, value: number): string {
        const texture = this.createDiceTexture(letter, value);
        return (texture.image as HTMLCanvasElement).toDataURL();
    }

    createDiceTexture(letter: string, value: number): THREE.Texture {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d')!;

        // Background (Wood color/texture simulation)
        ctx.fillStyle = '#e6c288'; // Light wood
        ctx.fillRect(0, 0, 256, 256);

        // Add some "grain"
        ctx.strokeStyle = '#d4a36a';
        ctx.lineWidth = 2;
        for (let i = 0; i < 20; i++) {
            ctx.beginPath();
            ctx.moveTo(0, Math.random() * 256);
            ctx.lineTo(256, Math.random() * 256);
            ctx.stroke();
        }

        // Border
        ctx.strokeStyle = '#8b5a2b';
        ctx.lineWidth = 10;
        ctx.strokeRect(5, 5, 246, 246);

        // Text
        ctx.fillStyle = '#000000';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        // Letter
        ctx.font = 'bold 160px "Times New Roman"';
        ctx.fillText(letter, 128, 138);

        // Value (Scrabble score)
        ctx.font = 'bold 40px "Times New Roman"';
        ctx.fillText(value.toString(), 200, 200);

        const texture = new THREE.CanvasTexture(canvas);
        return texture;
    }

    spawnDice(tile: Tile, position: CANNON.Vec3, isCommunity: boolean, scale: number = 1.0) {
        const baseSize = 1.5;
        const size = baseSize * scale;

        const letterTexture = this.createDiceTexture(tile.letter, tile.value);

        const geometry = new THREE.BoxGeometry(size, size, size);
        const material = new THREE.MeshStandardMaterial({
            map: letterTexture,
            roughness: 0.3,
            metalness: 0.0
        });

        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.scene.add(mesh);
        this.diceMeshes.push(mesh);

        // Physics Body
        const shape = new CANNON.Box(new CANNON.Vec3(size / 2, size / 2, size / 2));
        const body = new CANNON.Body({
            mass: 5, // Kg
            position: position,
            shape: shape,
            material: this.defaultMaterial,
            linearDamping: 0.4,
            angularDamping: 0.4,
            // Collision Filtering: Group 1 = Rolling, Group 2 = Static/Organized
            collisionFilterGroup: 1,
            collisionFilterMask: 1 // Collides with other rolling dice and walls (which should be Group 1)
        });

        // Add initial random spin/velocity
        body.angularVelocity.set(Math.random() * 20, Math.random() * 20, Math.random() * 20);
        body.velocity.set((Math.random() - 0.5) * 10, -5, (Math.random() - 0.5) * 10);

        this.world.addBody(body);
        this.diceBodies.push(body);

        // Link physics to visual and store Type
        mesh.userData = { body, isCommunity, isOrganized: false };
    }

    // Data structure to track animated dice
    animatedDice: {
        mesh: THREE.Mesh,
        body: CANNON.Body,
        targetPos: THREE.Vector3,
        midPos: THREE.Vector3,
        startPos: THREE.Vector3,
        startTime: number,
        duration: number
    }[] = [];

    update() {
        const now = performance.now();

        // Update Physics -> Visuals for non-animated dice
        for (let i = 0; i < this.diceMeshes.length; i++) {
            const mesh = this.diceMeshes[i];
            const body = this.diceBodies[i];

            // Check if this die is currently animating
            const animIndex = this.animatedDice.findIndex(a => a.mesh === mesh);

            if (animIndex !== -1) {
                // ANIMATION ACTIVE
                const anim = this.animatedDice[animIndex];

                // 1. Lock Rotation (Prevent Tilting/Edge Landing)
                // This is critical for "sliding" behavior.
                body.angularVelocity.set(0, 0, 0);
                body.quaternion.setFromEuler(0, 0, 0); // Force Flat (Face Up)

                const elapsed = (now - anim.startTime) / anim.duration;

                if (elapsed < 1.0) {
                    // 2. Guided Physics Movement (Solid Body)
                    // We calculate where the die *should* be (Ideal L-Shape Path)
                    // And apply Velocity/Force to get there. This allows checking collisions.

                    let idealPos: THREE.Vector3;

                    if (elapsed < 0.5) {
                        // Stage 1: Start -> Mid
                        const t = elapsed * 2;
                        // Cubic Out Easing
                        const easeT = 1 - Math.pow(1 - t, 3);
                        idealPos = new THREE.Vector3().lerpVectors(anim.startPos, anim.midPos, easeT);
                    } else {
                        // Stage 2: Mid -> Target
                        const t = (elapsed - 0.5) * 2;
                        const easeT = 1 - Math.pow(1 - t, 3);
                        idealPos = new THREE.Vector3().lerpVectors(anim.midPos, anim.targetPos, easeT);
                    }

                    // P-Controller for Velocity
                    // V = (Ideal - Current) * Gain
                    const k = 10.0; // Response speed
                    const currentPos = body.position;

                    body.velocity.set(
                        (idealPos.x - currentPos.x) * k,
                        (idealPos.y - currentPos.y) * k,
                        (idealPos.z - currentPos.z) * k
                    );

                    // Sync Mesh
                    mesh.position.copy(body.position as unknown as THREE.Vector3);
                    mesh.quaternion.copy(body.quaternion as unknown as THREE.Quaternion);

                } else {
                    // Animation Complete
                    mesh.position.copy(anim.targetPos);

                    // Set Physics Body to Static/Ghost
                    body.type = CANNON.Body.STATIC;
                    body.collisionFilterGroup = 2; // Static/Ghost Group
                    body.collisionFilterMask = 0; // Collides with nothing
                    body.position.set(anim.targetPos.x, anim.targetPos.y, anim.targetPos.z);
                    body.velocity.set(0, 0, 0);
                    body.angularVelocity.set(0, 0, 0);
                    body.updateMassProperties();

                    // Remove from animation list
                    this.animatedDice.splice(animIndex, 1);
                }
            } else {
                // Normal Physics Update
                mesh.position.copy(body.position as unknown as THREE.Vector3);
                mesh.quaternion.copy(body.quaternion as unknown as THREE.Quaternion);
            }
        }
    }

    organize(index: number, targetPos: THREE.Vector3) {
        // Find the Nth die and animate it
        if (index < this.diceMeshes.length) {
            const mesh = this.diceMeshes[index];
            const body = this.diceBodies[index];
            const startPos = mesh.position.clone();

            // Calculate "Safe" L-Shape Midpoint
            // Logic: Move X first, then Z. 
            // Creates a path: (Start.x, Start.z) -> (Target.x, Start.z) -> (Target.x, Target.z)
            // This allows the die to "slide over" to the correct column before sliding into the slot.
            let midPos = new THREE.Vector3(targetPos.x, startPos.y, startPos.z);

            // Edge Case: If Start and Target are in the same Z-row (approx), 
            // moving X first effectively ploughs through the row.
            // In that case, we should "Step Out" first.
            if (Math.abs(startPos.z - targetPos.z) < 1.5 && Math.abs(startPos.x - targetPos.x) > 2.0) {
                // Push 'out' in Z (towards camera or away, depending on available space)
                // For now, let's just push +2 in Z to clear the row
                midPos.set(startPos.x, startPos.y, startPos.z + 2.5);
            }

            // Start Animation
            this.animatedDice.push({
                mesh,
                body,
                targetPos: targetPos,
                midPos: midPos,
                startPos: startPos,
                startTime: performance.now(),
                duration: 1200 // Slightly slower for 2-step
            });

            // Wake body to ensure position updates stick if sleeping
            body.wakeUp();
        }
    }

    // Check if all dice have stopped moving (or close enough)
    isSettled(): boolean {
        const threshold = 0.1;
        return this.diceBodies.every(b => b.velocity.length() < threshold && b.angularVelocity.length() < threshold);
    }

    clear() {
        // Cleanup logic implementation needed
        this.diceMeshes.forEach(m => this.scene.remove(m));
        this.diceBodies.forEach(b => this.world.removeBody(b));
        this.diceMeshes = [];
        this.diceBodies = [];
    }
}
