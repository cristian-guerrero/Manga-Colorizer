document.addEventListener('DOMContentLoaded', () => {

    // === Elements ===
    const uploadStage = document.getElementById('upload-stage');
    const processingStage = document.getElementById('processing-stage');
    const viewerStage = document.getElementById('viewer-stage');
    
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');
    const folderInput = document.getElementById('folder-input');
    
    const queueCountEl = document.getElementById('queue-count');
    const progressFill = document.getElementById('progress-fill');
    const processingFilename = document.getElementById('processing-filename');
    
    const sliderContainer = document.getElementById('slider-container');
    const sliderImgBw = document.getElementById('slider-img-bw');
    const sliderImgColor = document.getElementById('slider-img-color');
    const sliderHandle = document.getElementById('slider-handle');
    
    const galleryStrip = document.getElementById('gallery-strip');
    const cardFooter = document.getElementById('card-footer');
    const statusBtn = document.getElementById('status-btn');
    const downloadBtn = document.getElementById('download-btn');
    const clearBtn = document.getElementById('clear-btn');

    // === State ===
    let fileQueue = [];
    let processedImages = [];
    let currentIndex = 0;
    let isProcessing = false;

    // === Event Listeners for UI ===
    clearBtn.addEventListener('click', resetApp);
    
    // Slider functionality
    let isDraggingSlider = false;

    const moveSlider = (e) => {
        if (!isDraggingSlider) return;
        const rect = sliderContainer.getBoundingClientRect();
        let x = e.clientX || (e.touches && e.touches[0].clientX);
        x = x - rect.left;
        
        let percentage = (x / rect.width) * 100;
        if (percentage < 0) percentage = 0;
        if (percentage > 100) percentage = 100;
        
        sliderHandle.style.left = `${percentage}%`;
        sliderImgColor.style.clipPath = `polygon(${percentage}% 0, 100% 0, 100% 100%, ${percentage}% 100%)`;
    };

    sliderContainer.addEventListener('mousedown', () => { isDraggingSlider = true; });
    window.addEventListener('mouseup', () => { isDraggingSlider = false; });
    window.addEventListener('mousemove', moveSlider);
    
    sliderContainer.addEventListener('touchstart', () => { isDraggingSlider = true; });
    window.addEventListener('touchend', () => { isDraggingSlider = false; });
    window.addEventListener('touchmove', moveSlider, {passive: true});

    // === Drag & Drop & Upload Handling ===
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.classList.add('dragover'), false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => dropZone.classList.remove('dragover'), false);
    });

    dropZone.addEventListener('drop', (e) => {
        let files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('image/'));
        if (files.length > 0) enqueueFiles(files);
    });

    fileInput.addEventListener('change', (e) => {
        let files = Array.from(e.target.files).filter(f => f.type.startsWith('image/'));
        if (files.length > 0) enqueueFiles(files);
    });

    folderInput.addEventListener('change', (e) => {
        let files = Array.from(e.target.files).filter(f => f.type.startsWith('image/'));
        if (files.length > 0) enqueueFiles(files);
    });

    function resetApp() {
        if (isProcessing) {
            alert('Wait until the current queue finishes or restart the app.');
            return;
        }
        fileQueue = [];
        processedImages = [];
        currentIndex = 0;
        
        fileInput.value = '';
        folderInput.value = '';
        
        galleryStrip.innerHTML = '';
        galleryStrip.classList.add('hidden');
        cardFooter.classList.add('hidden');
        
        switchStage(uploadStage);
        statusBtn.textContent = 'Colorization Complete!';
        statusBtn.disabled = true;
    }

    function switchStage(stageNode) {
        uploadStage.classList.add('hidden');
        processingStage.classList.add('hidden');
        viewerStage.classList.add('hidden');
        stageNode.classList.remove('hidden');
    }

    // === Queue Manager ===
    function enqueueFiles(files) {
        // Sort files alphabetically to respect Manga page ordering
        files.sort((a,b) => a.name.localeCompare(b.name));
        
        fileQueue = files;
        processedImages = [];
        currentIndex = 0;
        
        if (fileQueue.length > 0) {
            galleryStrip.classList.remove('hidden');
        } else {
            galleryStrip.classList.add('hidden');
        }

        switchStage(processingStage);
        processQueue();
    }

    async function processQueue() {
        isProcessing = true;
        
        for (let i = 0; i < fileQueue.length; i++) {
            currentIndex = i;
            let file = fileQueue[i];
            
            // Update UI
            queueCountEl.textContent = `${i + 1}/${fileQueue.length}`;
            progressFill.style.width = `${((i) / fileQueue.length) * 100}%`;
            processingFilename.textContent = `Colorizing: ${file.name}...`;

            try {
                const base64Original = await readAsBase64(file);
                const colorizedBase64 = await sendToBackend(file.name, base64Original);
                
                const cleanColorized = colorizedBase64.replace(/[\r\n\s]/g, '');
                processedImages.push({
                    name: file.name,
                    original: base64Original,
                    colorized: cleanColorized.startsWith('data:') ? cleanColorized : `data:image/png;base64,${cleanColorized}`
                });

                if (i === 0) {
                    // Show the first one immediately in the viewer while the rest load silently
                    switchStage(viewerStage);
                    cardFooter.classList.remove('hidden');
                    statusBtn.textContent = `Processing (${i+1}/${fileQueue.length})...`;
                } else if(viewerStage.classList.contains('hidden')) {
                     switchStage(viewerStage);
                }

                if (fileQueue.length > 0) {
                    addThumbnailToGallery(processedImages.length - 1);
                }
                
                if(i === 0) {
                     setViewerImage(0);
                }

                // Update background processing text
                 if (i > 0 && i < fileQueue.length - 1) {
                     statusBtn.textContent = `Processing (${i+1}/${fileQueue.length})...`;
                 }

            } catch (err) {
                console.error("Failed to process", file.name, err);
                alert(`Error processing ${file.name}`);
                // Break loop if server is dead
                break; 
            }
        }
        
        isProcessing = false;
        progressFill.style.width = `100%`;
        queueCountEl.textContent = `${fileQueue.length}/${fileQueue.length}`;
        
        statusBtn.textContent = 'Colorization Complete!';
        statusBtn.disabled = false; // Enable if you want to use it as a re-run button in future
    }

    function readAsBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    async function sendToBackend(filename, base64Data) {
        const payload = {
            imgName: filename,
            imgData: base64Data,
            colorize: true,
            upscale: true,
            denoise: false
        };

        const response = await fetch('/colorize-image-data', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            throw new Error(`Backend Error ${response.status}`);
        }

        const json = await response.json();
        
        if (json.msg && json.msg.includes('Already colored')) {
            // Already colored bypass
            return base64Data;
        }

        if (!json.colorImgData) {
            throw new Error(`Invalid Response`);
        }

        return json.colorImgData;
    }

    // === Viewer & Gallery ===
    function setViewerImage(index) {
        // Reset slider position to 50%
        sliderHandle.style.left = `50%`;
        sliderImgColor.style.clipPath = `polygon(50% 0, 100% 0, 100% 100%, 50% 100%)`;
        
        const data = processedImages[index];
        sliderImgBw.style.backgroundImage = `url("${data.original}")`;
        sliderImgColor.style.backgroundImage = `url("${data.colorized}")`;
        
        // Highlight correct thumb
        document.querySelectorAll('.gallery-thumb').forEach((img, i) => {
            if(i === index) img.classList.add('active');
            else img.classList.remove('active');
        });
    }

    function addThumbnailToGallery(index) {
        const data = processedImages[index];
        const img = document.createElement('img');
        img.src = data.colorized;
        img.className = 'gallery-thumb';
        img.addEventListener('click', () => setViewerImage(index));
        galleryStrip.appendChild(img);
    }

    // === Download Manager ===
    downloadBtn.addEventListener('click', async () => {
        if (processedImages.length === 0) return;
        
        if (processedImages.length === 1) {
            // Single download
            downloadURI(processedImages[0].colorized, `colored_${processedImages[0].name}`);
        } else {
            // Batch download using JSZip
            const originalText = downloadBtn.textContent;
            downloadBtn.textContent = 'Zipping...';
            downloadBtn.disabled = true;
            
            try {
                const zip = new JSZip();
                const folder = zip.folder("MangaColorizer_Batch");
                
                processedImages.forEach(img => {
                    // Extract base64 payload without prefix
                    const base64payload = img.colorized.split(',')[1];
                    folder.file(`colored_${img.name}`, base64payload, {base64: true});
                });
                
                const content = await zip.generateAsync({type:"blob"});
                
                // Create object URL and download
                const url = URL.createObjectURL(content);
                downloadURI(url, "MangaColorizer_Batch.zip");
                URL.revokeObjectURL(url);
                
            } catch (err) {
                console.error("Zipping failed:", err);
                alert("Failed to zip the files.");
            } finally {
                downloadBtn.textContent = originalText;
                downloadBtn.disabled = false;
            }
        }
    });
    
    function downloadURI(uri, name) {
        const link = document.createElement("a");
        link.download = name;
        link.href = uri;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
});
