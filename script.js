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

async function createReferenceDescriptors() {
    const descriptions = [];
    const img = await faceapi.fetchImage('https://your-photo-url.jpg');
    const detections = await faceapi.detectSingleFace(img).withFaceLandmarks().withFaceDescriptor();
    descriptions.push(new faceapi.LabeledFaceDescriptors('Your Name', [detections.descriptor]));
    return descriptions;
}

setup();