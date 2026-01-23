const video = document.getElementById('video');
const statusText = document.getElementById('status');

const MODEL_URL = 'https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights';

async function init() {
    statusText.innerText = "Loading AI Models... Please wait.";
    
    try {
        await Promise.all([
            faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
            faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
            faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
            faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL)
        ]);
        
        statusText.innerText = "AI Ready. Starting Camera...";
        startVideo();
    } catch (err) {
        statusText.innerHTML = `<span class="deny">Error loading models: ${err}</span>`;
    }
}

function startVideo() {
    navigator.mediaDevices.getUserMedia({ video: {} })
        .then(stream => {
            video.srcObject = stream;
            video.onplay = () => {
                console.log("Video playing, starting recognition...");
                runRecognition();
            };
        })
        .catch(err => statusText.innerText = "Camera Access Denied: " + err);
}

async function runRecognition() {

    const labeledDescriptors = await loadRegisteredFaces();

    const faceMatcher = new faceapi.FaceMatcher(labeledDescriptors, 0.6);

    const canvas = faceapi.createCanvasFromMedia(video);
    document.getElementById('container').append(canvas);
    const displaySize = { width: video.width, height: video.height };
    faceapi.matchDimensions(canvas, displaySize);

    setInterval(async () => {
        const detections = await faceapi.detectAllFaces(video, new faceapi.TinyFaceDetectorOptions())
            .withFaceLandmarks()
            .withFaceDescriptors();
        
        const resizedDetections = faceapi.resizeResults(detections, displaySize);
        canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);

        resizedDetections.forEach(detection => {
            const result = faceMatcher.findBestMatch(detection.descriptor);
            const box = detection.detection.box;
            
            const isKnown = result.label !== 'unknown';
            const color = isKnown ? '#00f2ff' : '#ef4444';
            
            const drawBox = new faceapi.draw.DrawBox(box, { 
                label: isKnown ? `AUTHORIZED: ${result.label.toUpperCase()}` : "UNAUTHORIZED",
                boxColor: color 
            });
            drawBox.draw(canvas);

            const statusEl = document.getElementById('status');
            if (isKnown) {
                statusEl.innerHTML = `<span class="grant">ACCESS GRANTED: ${result.label}</span>`;
                updateLogs(`Access Granted: ${result.label}`, true);
            } else {
                statusEl.innerHTML = `<span class="deny">ACCESS DENIED: UNKNOWN</span>`;
            }
        });
    }, 200);
}

function updateLogs(msg, isSuccess) {
    const logBox = document.getElementById('logs');
    const time = new Date().toLocaleTimeString();
    const color = isSuccess ? '#22c55e' : '#ef4444';
    

    if (!logBox.innerText.includes(msg)) {
        logBox.innerHTML += `<div style="color: ${color}">[${time}] ${msg}</div>`;
        logBox.scrollTop = logBox.scrollHeight;
    }
}

async function registerFace() {
    const name = document.getElementById('userName').value;
    if (!name) return alert("Please enter a name first!");

    statusText.innerText = "Scanning face... Stay still.";

    const detection = await faceapi.detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptor();

    if (detection) {
        const descriptorArray = Array.from(detection.descriptor);
        
        const db = JSON.parse(localStorage.getItem('faceDb') || '[]');
        db.push({ name, descriptor: descriptorArray });
        localStorage.setItem('faceDb', JSON.stringify(db));

        statusText.innerHTML = `<span class="grant">Registration Successful! Refreshing...</span>`;
        setTimeout(() => location.reload(), 1000);
    } else {
        alert("Face not detected. Ensure your face is centered and well-lit.");
    }
}

async function loadRegisteredFaces() {
    const db = JSON.parse(localStorage.getItem('faceDb') || '[]');
    
    if (db.length === 0) return [new faceapi.LabeledFaceDescriptors('Empty', [new Float32Array(128)])];

    return db.map(user => {
        const desc = new Float32Array(user.descriptor);
        return new faceapi.LabeledFaceDescriptors(user.name, [desc]);
    });
}

function resetDatabase() {
    if(confirm("Delete all registered faces?")) {
        localStorage.removeItem('faceDb');
        location.reload();
    }
}
function addLog(message, isGrant = false) {
    const logContainer = document.getElementById('logs');
    const time = new Date().toLocaleTimeString();
    const colorClass = isGrant ? 'grant' : 'deny';
    logContainer.innerHTML += `[${time}] <span class="${colorClass}">${message}</span><br>`;
    logContainer.scrollTop = logContainer.scrollHeight;
}

refreshUserList();
function refreshUserList() {
    const userListContainer = document.getElementById('user-list');
    const db = JSON.parse(localStorage.getItem('faceDb') || '[]');
    
    if (db.length === 0) {
        userListContainer.innerHTML = '<p style="font-size: 0.7rem; padding: 10px; color: #64748b;">No personnel enrolled.</p>';
        return;
    }

    userListContainer.innerHTML = db.map((user, index) => `
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px; border-bottom: 1px solid #334155; font-size: 0.85rem;">
            <span>${user.name}</span>
            <button onclick="deleteUser(${index})" style="background: none; border: 1px solid #ef4444; color: #ef4444; font-size: 0.6rem; padding: 2px 6px; border-radius: 4px; cursor: pointer;">
                REVOKE
            </button>
        </div>
    `).join('');
}

function deleteUser(index) {
    let db = JSON.parse(localStorage.getItem('faceDb') || '[]');
    const userName = db[index].name;
    
    if (confirm(`Revoke access for ${userName}?`)) {
        db.splice(index, 1);
        localStorage.setItem('faceDb', JSON.stringify(db));
        addLog(`Revoked: ${userName}`, false);
        refreshUserList();
        location.reload(); 
    }
}
refreshUserList();
init();