import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { DiceManager } from './DiceManager';
import type { Tile } from '../logic/Deck';

export class TableScene {
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    world: CANNON.World;
    diceManager: DiceManager;

    constructor(canvas: HTMLCanvasElement) {
        // 1. Setup Three.js
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x101010); // Dark background

        this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
        this.camera.position.set(0, 15, 10);
        this.camera.lookAt(0, 0, 0);

        this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;

        // 2. Setup Lighting
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
        this.scene.add(ambientLight);

        const spotLight = new THREE.SpotLight(0xffffff, 100); // Increased intensity for Three r150+ standard
        spotLight.position.set(0, 20, 0);
        spotLight.castShadow = true;
        this.scene.add(spotLight);

        // 3. Setup Physics
        this.world = new CANNON.World({
            gravity: new CANNON.Vec3(0, -9.82, 0), // m/s²
        });

        // Materials
        // We need to grab the material from DiceManager after it's created, or pass one in.
        // Ideally, we create them here.
        const groundMat = new CANNON.Material();

        // 4. Create Table
        this.createTable(groundMat);

        // 5. Dice Manager
        this.diceManager = new DiceManager(this.scene, this.world);

        // Create Contact Material (Dice Material is in DiceManager... accessing it directly is a bit hacky but works)
        const diceMat = this.diceManager.defaultMaterial;

        const diceGroundContact = new CANNON.ContactMaterial(groundMat, diceMat, {
            friction: 0.1,
            restitution: 0.3 // Reduced bounciness
        });
        const diceDiceContact = new CANNON.ContactMaterial(diceMat, diceMat, {
            friction: 0.1,
            restitution: 0.3
        });

        this.world.addContactMaterial(diceGroundContact);
        this.world.addContactMaterial(diceDiceContact);

        // 6. Visual Placeholders
        this.createPlaceholders();

        // Resize Handler
        window.addEventListener('resize', this.onWindowResize.bind(this));
    }

    createTable(mat: CANNON.Material) {
        // Visual Table (Green Felt)
        const geometry = new THREE.PlaneGeometry(20, 10);
        const material = new THREE.MeshStandardMaterial({
            color: 0x016628, // Green felt color
            roughness: 0.8
        });
        const tableMesh = new THREE.Mesh(geometry, material);
        tableMesh.rotation.x = -Math.PI / 2;
        tableMesh.receiveShadow = true;
        this.scene.add(tableMesh);

        // Physics Table Floor
        const groundBody = new CANNON.Body({
            type: CANNON.Body.STATIC,
            shape: new CANNON.Plane(),
            material: mat,
            collisionFilterGroup: 1,
            collisionFilterMask: 1
        });
        groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0); // Rotate to flat
        this.world.addBody(groundBody);

        // Walls to keep dice on table (Normals must point INWARDS to (0,0,0))
        this.createWall(new CANNON.Vec3(0, 0, 5), new CANNON.Vec3(0, Math.PI, 0)); // Bottom (Face -Z)
        this.createWall(new CANNON.Vec3(0, 0, -5), new CANNON.Vec3(0, 0, 0)); // Top (Face +Z)
        this.createWall(new CANNON.Vec3(10, 0, 0), new CANNON.Vec3(0, -Math.PI / 2, 0)); // Right (Face -X)
        this.createWall(new CANNON.Vec3(-10, 0, 0), new CANNON.Vec3(0, Math.PI / 2, 0)); // Left (Face +X)
    }

    createWall(position: CANNON.Vec3, rotation: CANNON.Vec3) {
        const shape = new CANNON.Plane();
        const body = new CANNON.Body({
            mass: 0,
            collisionFilterGroup: 1,
            collisionFilterMask: 1 // Collides with rolling dice
        });
        body.addShape(shape);
        body.position.copy(position);
        body.quaternion.setFromEuler(rotation.x, rotation.y, rotation.z);
        this.world.addBody(body);
    }

    rollDice(tiles: Tile[], isCommunity: boolean) {
        // Prevent overlap by spacing them out based on index
        tiles.forEach((tile, i) => {
            const spacing = 2.0;
            const offset = (tiles.length - 1) * spacing / 2;
            const xBase = isCommunity ? 0 : -5;

            // Linear spacing + small random jitter
            const x = xBase + (i * spacing - offset) + (Math.random() - 0.5) * 0.5;
            const y = 8 + Math.random() * 2;
            const z = (Math.random() - 0.5) * 1.0;

            const scale = isCommunity ? 1.0 : 0.75; // Player dice 25% smaller
            this.diceManager.spawnDice(tile, new CANNON.Vec3(x, y, z), isCommunity, scale);
        });
    }

    clearDice() {
        this.diceManager.clear();
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    // Placeholders property
    placeholders: THREE.Mesh[] = [];
    playerPlaceholders: THREE.Mesh[] = [];

    // Adding methods to TableScene
    createPlaceholders() {
        // Community Placeholders (Yellow)
        const spacing = 2.0;
        const count = 5;
        const offset = (count - 1) * spacing / 2;

        for (let i = 0; i < count; i++) {
            const x = i * spacing - offset;
            const geometry = new THREE.PlaneGeometry(1.6, 1.6);
            const material = new THREE.MeshBasicMaterial({
                color: 0xffff00,
                transparent: true,
                opacity: 0.2,
                side: THREE.DoubleSide
            });
            const plane = new THREE.Mesh(geometry, material);
            plane.rotation.x = -Math.PI / 2;
            plane.position.set(x, 0.01, 0); // Slightly above felt
            this.scene.add(plane);
            this.placeholders.push(plane);
        }

        // Player Placeholders (Light Green)
        const playerSpacing = 2.0;
        const playerCount = 3;
        const playerOffset = (playerCount - 1) * playerSpacing / 2;

        for (let i = 0; i < playerCount; i++) {
            const x = i * playerSpacing - playerOffset;
            const geometry = new THREE.PlaneGeometry(1.6, 1.6);
            const material = new THREE.MeshBasicMaterial({
                color: 0x90ee90, // Light Green
                transparent: true,
                opacity: 0.4,
                side: THREE.DoubleSide
            });
            const plane = new THREE.Mesh(geometry, material);
            plane.rotation.x = -Math.PI / 2;
            plane.position.set(x, 0.01, 4.5); // Closer to camera
            this.scene.add(plane);
            this.playerPlaceholders.push(plane);
        }
    }

    organizeDice() {
        let commSlotIndex = 0;
        let playerSlotIndex = 0;

        // Iterate ALL dice and check tag
        // Iterate ALL dice and check tag
        this.diceManager.diceMeshes.forEach((mesh, i) => {
            if (mesh.userData.isCommunity) {
                // It's a community die
                if (!mesh.userData.isOrganized) {
                    if (commSlotIndex < this.placeholders.length) {
                        const target = this.placeholders[commSlotIndex].position.clone();
                        target.y = 0.75 + 0.05;
                        this.diceManager.organize(i, target);
                        mesh.userData.isOrganized = true;
                    }
                }
                // ALWAYS increment index for every community die found
                commSlotIndex++;
            } else {
                // It's a player die
                if (!mesh.userData.isOrganized) {
                    if (playerSlotIndex < this.playerPlaceholders.length) {
                        const target = this.playerPlaceholders[playerSlotIndex].position.clone();
                        target.y = 0.75 + 0.05;
                        this.diceManager.organize(i, target);
                        mesh.userData.isOrganized = true;
                    }
                }
                // ALWAYS increment index for every player die found
                playerSlotIndex++;
            }
        });
    }

    animate() {
        requestAnimationFrame(this.animate.bind(this));

        // Step Physics
        this.world.fixedStep();

        // Update Dice
        this.diceManager.update();

        // Simple stability check: If dice exist and haven't been organized...
        // Needs state tracking. 
        // Let's do it in update loop in main.ts? 
        // Or add a method `organizeCommunityCards` on TableScene that main.ts calls after a delay.

        // Render
        this.renderer.render(this.scene, this.camera);
    }
}
