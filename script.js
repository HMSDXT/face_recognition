const video = document.getElementById('video');
const statusText = document.getElementById('status');

const MODEL_URL = 'https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights';

async function setup() {
    await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
        faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL)
    ]);
    
    statusText.innerText = "Models Loaded. Starting Camera...";
    startVideo();
}

function startVideo() {
    navigator.mediaDevices.getUserMedia({ video: {} })
        .then(stream => {
            video.srcObject = stream;
            recognize();
        })
        .catch(err => statusText.innerText = "Camera Error: " + err);
}

async function recognize() {
    const labeledDescriptors = await createReferenceDescriptors();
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

        const results = resizedDetections.map(d => faceMatcher.findBestMatch(d.descriptor));

        results.forEach((result, i) => {
            const box = resizedDetections[i].detection.box;
            const drawBox = new faceapi.draw.DrawBox(box, { label: result.toString() });
            drawBox.draw(canvas);

            if (result.label !== 'unknown') {
                statusText.innerHTML = `<span class="grant">ACCESS GRANTED: ${result.label}</span>`;
            } else {
                statusText.innerHTML = `<span class="deny">ACCESS DENIED: Unknown User</span>`;
            }
        });
    }, 100);
}
let labeledDescriptors = [];
async function registerFace() {
    const name = document.getElementById('userName').value;
    if (!name) return alert("Please enter a name");
    statusText.innerText = "Scanning... Keep still.";
    const detection = await faceapi.detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptor();
    if (detection) {
        const descriptorArray = Array.from(detection.descriptor);
        const savedData = JSON.parse(localStorage.getItem('faceDb') || '[]');
        savedData.push({ name, descriptor: descriptorArray });
        localStorage.setItem('faceDb', JSON.stringify(savedData));
        statusText.innerHTML = `<span class="grant">Success! Registered ${name}.</span>`;
        labeledDescriptors = await createReferenceDescriptors();
        alert("Face Registered! You can now test the recognition.");
    } else {
        statusText.innerText = "Failed: Face not clear enough. Try better lighting.";
    }
}
async function createReferenceDescriptors() {
    const savedData = JSON.parse(localStorage.getItem('faceDb') || '[]');
    if (savedData.length === 0) return [];
    return savedData.map(user => {
        const faceDescriptor = new Float32Array(user.descriptor);
        return new faceapi.LabeledFaceDescriptors(user.name, [faceDescriptor]);
    });
}

setup();