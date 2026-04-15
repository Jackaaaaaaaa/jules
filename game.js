import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

// Global variables
let camera, scene, renderer, controls;
let container = document.getElementById('game-container');
let blocker = document.getElementById('blocker');
let instructions = document.getElementById('instructions');

// Movement state
let moveForward = false;
let moveBackward = false;
let moveLeft = false;
let moveRight = false;
let canJump = false;

let prevTime = performance.now();
const velocity = new THREE.Vector3();
const direction = new THREE.Vector3();

// Based on memory: player width 20, height 40, camera height 20.
// Let's assume these are scaled down for our three.js world to be somewhat realistic (e.g., 1 voxel = 1 unit).
// Actually, memory says "camera height of 20 voxels". Let's put the camera at y=20.
const CAMERA_HEIGHT = 20;

init();
animate();

function init() {
    // 1. Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87CEEB); // Sky blue
    scene.fog = new THREE.Fog(0x87CEEB, 0, 150);

    // 2. Camera
    camera = new THREE.PerspectiveCamera(75, container.clientWidth / container.clientHeight, 0.1, 1000);
    // Note: The memory states camera height is 20 voxels. We'll set this up during player movement implementation.

    // 3. Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    // 4. Lights
    const ambientLight = new THREE.AmbientLight(0xeeeeee);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(1, 1, 0.5).normalize();
    scene.add(directionalLight);

    // 5. Generate World
    generateWorld();

    // 6. Controls
    controls = new PointerLockControls(camera, document.body);

    instructions.addEventListener('click', function () {
        controls.lock();
    });

    controls.addEventListener('lock', function () {
        instructions.style.display = 'none';
        blocker.style.display = 'none';
    });

    controls.addEventListener('unlock', function () {
        blocker.style.display = 'flex';
        instructions.style.display = '';
    });

    scene.add(controls.getObject());

    // Position camera
    controls.getObject().position.y = CAMERA_HEIGHT;

    // 7. Event Listeners for Movement
    const onKeyDown = function (event) {
        switch (event.code) {
            case 'ArrowUp':
            case 'KeyW':
                moveForward = true;
                break;
            case 'ArrowLeft':
            case 'KeyA':
                moveLeft = true;
                break;
            case 'ArrowDown':
            case 'KeyS':
                moveBackward = true;
                break;
            case 'ArrowRight':
            case 'KeyD':
                moveRight = true;
                break;
            case 'Space':
                if (canJump === true) velocity.y += 35;
                canJump = false;
                break;
        }
    };

    const onKeyUp = function (event) {
        switch (event.code) {
            case 'ArrowUp':
            case 'KeyW':
                moveForward = false;
                break;
            case 'ArrowLeft':
            case 'KeyA':
                moveLeft = false;
                break;
            case 'ArrowDown':
            case 'KeyS':
                moveBackward = false;
                break;
            case 'ArrowRight':
            case 'KeyD':
                moveRight = false;
                break;
        }
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);

    // Resize handler
    window.addEventListener('resize', onWindowResize);
}

function generateWorld() {
    const geometry = new THREE.BoxGeometry(1, 1, 1);

    // Some basic materials for grass and dirt
    const materials = [
        new THREE.MeshLambertMaterial({ color: 0x44aa44 }), // Grass
        new THREE.MeshLambertMaterial({ color: 0x885522 })  // Dirt
    ];

    const worldSize = 50; // Size of the grid

    // To make it efficient, we could use InstancedMesh, but for a simple "teens physics" example,
    // a basic generation might be ok if the size is small.
    // Let's use an InstancedMesh for better performance if possible, or just normal meshes.
    // Given the small size of the request, normal meshes might be simpler to write, but
    // InstancedMesh is better. We'll use InstancedMesh.

    const count = worldSize * worldSize;
    const instancedMesh = new THREE.InstancedMesh(geometry, materials[0], count);

    const dummy = new THREE.Object3D();
    let i = 0;

    for (let x = -worldSize / 2; x < worldSize / 2; x++) {
        for (let z = -worldSize / 2; z < worldSize / 2; z++) {
            dummy.position.set(x, 0, z);
            dummy.updateMatrix();
            instancedMesh.setMatrixAt(i, dummy.matrix);

            // Randomly sprinkle some dirt
            if (Math.random() > 0.8) {
                instancedMesh.setColorAt(i, new THREE.Color(0x885522)); // Dirt
            } else {
                instancedMesh.setColorAt(i, new THREE.Color(0x44aa44)); // Grass
            }
            i++;
        }
    }

    instancedMesh.instanceMatrix.needsUpdate = true;
    if (instancedMesh.instanceColor) {
        instancedMesh.instanceColor.needsUpdate = true;
    }

    scene.add(instancedMesh);
}

function onWindowResize() {
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
}

function animate() {
    requestAnimationFrame(animate);

    const time = performance.now();

    if (controls.isLocked === true) {
        const delta = (time - prevTime) / 1000;

        velocity.x -= velocity.x * 10.0 * delta;
        velocity.z -= velocity.z * 10.0 * delta;

        // Gravity
        velocity.y -= 9.8 * 10.0 * delta; // 100.0 = mass

        direction.z = Number(moveForward) - Number(moveBackward);
        direction.x = Number(moveRight) - Number(moveLeft);
        direction.normalize(); // this ensures consistent movements in all directions

        if (moveForward || moveBackward) velocity.z -= direction.z * 400.0 * delta;
        if (moveLeft || moveRight) velocity.x -= direction.x * 400.0 * delta;

        controls.moveRight(-velocity.x * delta);
        controls.moveForward(-velocity.z * delta);

        controls.getObject().position.y += (velocity.y * delta); // new behavior

        // Floor collision
        if (controls.getObject().position.y < CAMERA_HEIGHT) {
            velocity.y = 0;
            controls.getObject().position.y = CAMERA_HEIGHT;
            canJump = true;
        }
    }

    prevTime = time;

    renderer.render(scene, camera);
}
