let sourceImg; // Stores the original photo
let displayImg; // Stores the dithered version
let fileInput;
let algorithmSelect;
let paletteSelect; // UI for palette selection
let scaleInput; // UI for dither scale (number input)
let exportButton; // UI for exporting image
let exportSvgButton; // UI for exporting SVG
let palettes; // Holds all color palettes
let pickButton, fileLabel; // Custom file input UI
let duotoneColor1, duotoneColor2; // Custom Duotone colors

// Image adjustment UI elements
let brightnessSlider, contrastSlider;
let brightnessLabel, contrastLabel;

// Cache for brightness/contrast adjustments
let adjustedImg; // Cached image with brightness/contrast applied
let lastBrightness = 0;
let lastContrast = 1;

const panelWidth = 240; // Set a fixed width for the side panel

// Error diffusion kernel definitions
const ERROR_DIFFUSION_KERNELS = {
  "Floyd-Steinberg": [
    { dx: 1, dy: 0, weight: 7 / 16 },
    { dx: -1, dy: 1, weight: 3 / 16 },
    { dx: 0, dy: 1, weight: 5 / 16 },
    { dx: 1, dy: 1, weight: 1 / 16 },
  ],
  Atkinson: [
    { dx: 1, dy: 0, weight: 1 / 8 },
    { dx: 2, dy: 0, weight: 1 / 8 },
    { dx: -1, dy: 1, weight: 1 / 8 },
    { dx: 0, dy: 1, weight: 1 / 8 },
    { dx: 1, dy: 1, weight: 1 / 8 },
    { dx: 0, dy: 2, weight: 1 / 8 },
  ],
  "Jarvis-Judice-Ninke": [
    { dx: 1, dy: 0, weight: 7 / 48 },
    { dx: 2, dy: 0, weight: 5 / 48 },
    { dx: -2, dy: 1, weight: 3 / 48 },
    { dx: -1, dy: 1, weight: 5 / 48 },
    { dx: 0, dy: 1, weight: 7 / 48 },
    { dx: 1, dy: 1, weight: 5 / 48 },
    { dx: 2, dy: 1, weight: 3 / 48 },
    { dx: -2, dy: 2, weight: 1 / 48 },
    { dx: -1, dy: 2, weight: 3 / 48 },
    { dx: 0, dy: 2, weight: 5 / 48 },
    { dx: 1, dy: 2, weight: 3 / 48 },
    { dx: 2, dy: 2, weight: 1 / 48 },
  ],
  "Two-Row Sierra": [
    { dx: 1, dy: 0, weight: 4 / 16 },
    { dx: 2, dy: 0, weight: 3 / 16 },
    { dx: -2, dy: 1, weight: 1 / 16 },
    { dx: -1, dy: 1, weight: 2 / 16 },
    { dx: 0, dy: 1, weight: 3 / 16 },
    { dx: 1, dy: 1, weight: 2 / 16 },
    { dx: 2, dy: 1, weight: 1 / 16 },
  ],
};

// Ordered dithering matrices (Bayer + generated)
const ORDERED_MATRICES = {
  "2x2": {
    size: 2,
    matrix: [
      [0, 2],
      [3, 1],
    ],
    divisor: 4,
  },
  "4x4": {
    size: 4,
    matrix: [
      [0, 8, 2, 10],
      [12, 4, 14, 6],
      [3, 11, 1, 9],
      [15, 7, 13, 5],
    ],
    divisor: 16,
  },
  "8x8": {
    size: 8,
    matrix: [
      [0, 32, 8, 40, 2, 34, 10, 42],
      [48, 16, 56, 24, 50, 18, 58, 26],
      [12, 44, 4, 36, 14, 46, 6, 38],
      [60, 28, 52, 20, 62, 30, 54, 22],
      [3, 35, 11, 43, 1, 33, 9, 41],
      [51, 19, 59, 27, 49, 17, 57, 25],
      [15, 47, 7, 39, 13, 45, 5, 37],
      [63, 31, 55, 23, 61, 29, 53, 21],
    ],
    divisor: 64,
  },
};

function setup() {
  // The canvas where the image is drawn
  let canvas = createCanvas(windowWidth - panelWidth, windowHeight);
  canvas.position(panelWidth, 0); // Position canvas to the right of the panel
  pixelDensity(1); // Critical for mobile performance
  noSmooth();

  // Initial placeholder text
  background(220);
  textAlign(CENTER, CENTER);
  textSize(20);
  fill(50);
  text("Upload an image first from the side panel.", width / 2, height / 2);

  palettes = {
    // Core palettes
    Custom: [color("#000000"), color("#62d0a6")],
    "Black & White": [color(0), color(255)],
    CMYK: [
      color(0, 255, 255),
      color(255, 0, 255),
      color(255, 255, 0),
      color(0),
      color(255),
    ],
    "Warm Sunset": [
      color("#2d1e2f"),
      color("#d7263d"),
      color("#f46036"),
      color("#f9c80e"),
      color("#ffe9b3"),
    ],
    "Retro Pop": [
      color("#1d1b1f"),
      color("#ff3864"),
      color("#35ff69"),
      color("#00bfff"),
      color("#ffd166"),
      color("#f8f9fa"),
    ],
    "Web Safe 8": [
      color("#000000"),
      color("#ffffff"),
      color("#ff0000"),
      color("#00ff00"),
      color("#0000ff"),
      color("#ffff00"),
      color("#00ffff"),
      color("#ff00ff"),
    ],
  };

  // --- GUI PANEL SETUP ---
  // Create a div to act as a side panel for all UI elements
  let sidePanel = createDiv("");
  sidePanel.position(0, 0);
  sidePanel.size(panelWidth, windowHeight);
  sidePanel.style("background-color", "#e8f5f1"); // light tint of #2D8C74
  sidePanel.style("border-right", "1px solid #2D8C74");
  sidePanel.style("padding", "20px");
  sidePanel.style("box-sizing", "border-box");

  let title = createP("DITHERING");
  title.style("color", "#0f3e32");
  title.style("font-family", "sans-serif");
  title.style("font-size", "28px");
  title.style("font-weight", "500");
  title.style("letter-spacing", "6px");
  title.style("margin", "0 0 12px 0");
  title.style("text-align", "center");

  // 1. Create the File Input
  fileInput = createFileInput(handleFile);
  fileInput.style("opacity", "0");
  fileInput.style("position", "absolute");
  fileInput.style("pointer-events", "none");

  pickButton = createButton("Upload image");
  pickButton.style("font-size", "14px");
  pickButton.style("padding", "10px 14px");
  pickButton.style("margin-top", "20px");
  pickButton.style("color", "#145847ff");
  pickButton.style("border", "1px solid #2D8C74");
  pickButton.style("border-radius", "4px");
  pickButton.style("width", "100%");
  pickButton.style("cursor", "pointer");
  pickButton.style(
    "transition",
    "background-color 0.4s ease, color 0.4s ease, transform 0.4s ease"
  );
  pickButton.mouseOver(() => pickButton.style("background-color", "#d6f0e9ff"));
  pickButton.mouseOut(() =>
    pickButton.style("background-color", "transparent")
  );
  pickButton.mousePressed(() => fileInput.elt.click());

  fileLabel = createSpan("No file selected");
  fileLabel.style("display", "block");
  fileLabel.style("margin", "6px 0 12px 0");
  fileLabel.style("font-size", "12px");
  fileLabel.style("color", "#1f5f4f");

  fileInput.changed(() => {
    const name = fileInput.elt.files?.[0]?.name || "No file selected";
    fileLabel.html(name);
  });

  // --- CONTROLS ---

  // 2. Create the Algorithm Dropdown Selector
  let algoLabel = createP("Dithering Algorithm:");
  styleLabel(algoLabel);
  algorithmSelect = createSelect();

  // Add all error diffusion algorithms
  Object.keys(ERROR_DIFFUSION_KERNELS).forEach((name) => {
    algorithmSelect.option(name);
  });

  // Add ordered dither options
  algorithmSelect.option("Ordered 2x2");
  algorithmSelect.option("Ordered 4x4");
  algorithmSelect.option("Ordered 8x8");

  algorithmSelect.selected("Floyd-Steinberg");
  algorithmSelect.style("font-size", "16px");
  algorithmSelect.style("padding", "8px");
  algorithmSelect.style("border", "1px solid #2D8C74");
  algorithmSelect.style("border-radius", "6px");
  algorithmSelect.style("background-color", "#f4fbf8");
  algorithmSelect.style("width", "200px");
  algorithmSelect.style("color", "#124436");
  algorithmSelect.changed(() => {
    if (sourceImg) processDither();
  });

  // Create the Palette Dropdown Selector
  let paletteLabel = createP("Color Palette:");
  styleLabel(paletteLabel);
  paletteSelect = createSelect();

  Object.keys(palettes).forEach((name) => {
    paletteSelect.option(name);
  });

  paletteSelect.selected("Custom");
  paletteSelect.style("font-size", "16px");
  paletteSelect.style("padding", "8px");
  paletteSelect.style("border", "1px solid #2D8C74");
  paletteSelect.style("border-radius", "6px");
  paletteSelect.style("background-color", "#f4fbf8");
  paletteSelect.style("width", "200px");
  paletteSelect.style("color", "#124436");

  // Duotone Custom Colors UI
  let duotoneContainer = createDiv("");
  duotoneContainer.style("display", "flex");
  duotoneContainer.style("justify-content", "space-between");
  duotoneContainer.style("margin-top", "10px");
  duotoneContainer.style("width", "200px");

  duotoneColor1 = createColorPicker("#000000");
  duotoneColor1.style("width", "95px");
  duotoneColor1.style("height", "30px");
  duotoneColor1.style("cursor", "pointer");
  duotoneColor1.style("border", "1px solid #2D8C74");
  duotoneColor1.input(() => {
    if (sourceImg && paletteSelect.value() === "Custom") processDither();
  });

  duotoneColor2 = createColorPicker("#62d0a6");
  duotoneColor2.style("width", "95px");
  duotoneColor2.style("height", "30px");
  duotoneColor2.style("cursor", "pointer");
  duotoneColor2.style("border", "1px solid #2D8C74");
  duotoneColor2.input(() => {
    if (sourceImg && paletteSelect.value() === "Custom") processDither();
  });

  duotoneColor1.parent(duotoneContainer);
  duotoneColor2.parent(duotoneContainer);

  paletteSelect.changed(() => {
    if (paletteSelect.value() === "Custom") {
      duotoneContainer.style("display", "flex");
    } else {
      duotoneContainer.style("display", "none");
    }
    if (sourceImg) processDither();
  });

  // 3. Create the Dither Scale Number Input
  let scaleLabel = createP("Dither Scale:");
  styleLabel(scaleLabel);
  scaleInput = createInput("3", "number");
  scaleInput.attribute("min", "1");
  scaleInput.attribute("max", "12");
  scaleInput.attribute("step", "1");
  scaleInput.style("width", "180");
  scaleInput.style("padding", "8px");
  scaleInput.style("border", "1px solid #2D8C74");
  scaleInput.style("border-radius", "6px");
  scaleInput.style("background-color", "#f4fbf8");
  scaleInput.style("color", "#124436");
  scaleInput.input(() => {
    if (sourceImg) processDither();
  });

  // 4. Create Brightness and Contrast Sliders
  brightnessLabel = createP("Brightness:");
  styleLabel(brightnessLabel);
  brightnessSlider = createSlider(-100, 100, 0, 1); // Range, default, step
  brightnessSlider.style("width", "200px");
  brightnessSlider.style("accent-color", "#2D8C74");
  brightnessSlider.input(() => {
    if (sourceImg) processDither();
  });

  contrastLabel = createP("Contrast:");
  styleLabel(contrastLabel);
  contrastSlider = createSlider(0, 1, 0.5, 0.1); // Range, default, step
  contrastSlider.style("width", "200px");
  contrastSlider.style("accent-color", "#2D8C74");
  contrastSlider.input(() => {
    if (sourceImg) processDither();
  });

  // 6. Create the Export Button
  exportButton = createButton("Export PNG");
  exportButton.style("font-size", "16px");
  exportButton.style("padding", "10px 20px");
  exportButton.style("margin-top", "20px");
  exportButton.style("background-color", "#2D8C74");
  exportButton.style("color", "white");
  exportButton.style("border", "none");
  exportButton.style("border-radius", "4px");
  exportButton.style("cursor", "pointer");
  exportButton.style("width", "100%");
  exportButton.style(
    "transition",
    "background-color 0.2s ease, transform 0.2s ease"
  );
  exportButton.mouseOver(() =>
    exportButton.style("background-color", "#37a488")
  );
  exportButton.mouseOut(() =>
    exportButton.style("background-color", "#2D8C74")
  );
  exportButton.mousePressed(exportImage);

  exportSvgButton = createButton("Export SVG");
  exportSvgButton.style("font-size", "16px");
  exportSvgButton.style("padding", "10px 20px");
  exportSvgButton.style("margin-top", "10px");
  exportSvgButton.style("background-color", "#2D8C74");
  exportSvgButton.style("color", "white");
  exportSvgButton.style("border", "none");
  exportSvgButton.style("border-radius", "4px");
  exportSvgButton.style("cursor", "pointer");
  exportSvgButton.style("width", "100%");
  exportSvgButton.style(
    "transition",
    "background-color 0.2s ease, transform 0.2s ease"
  );
  exportSvgButton.mouseOver(() =>
    exportSvgButton.style("background-color", "#37a488")
  );
  exportSvgButton.mouseOut(() =>
    exportSvgButton.style("background-color", "#2D8C74")
  );
  exportSvgButton.mousePressed(exportSVG);

  // Add all elements to the panel
  title.parent(sidePanel);
  fileInput.parent(sidePanel);
  pickButton.parent(sidePanel);
  fileLabel.parent(sidePanel);
  algoLabel.parent(sidePanel);
  algorithmSelect.parent(sidePanel);
  paletteLabel.parent(sidePanel);
  paletteSelect.parent(sidePanel);
  duotoneContainer.parent(sidePanel);
  scaleLabel.parent(sidePanel);
  scaleInput.parent(sidePanel);
  brightnessLabel.parent(sidePanel);
  brightnessSlider.parent(sidePanel);
  contrastLabel.parent(sidePanel);
  contrastSlider.parent(sidePanel);
  exportButton.parent(sidePanel);
  exportSvgButton.parent(sidePanel);
}

function styleLabel(label) {
  label.style("color", "#124436");
  label.style("font-family", "sans-serif");
  label.style("padding", "8px");
  label.style("font-size", "14px");
  label.style("margin", "10px 0 0 0");
}

function handleFile(file) {
  if (file.type === "image") {
    loadImage(
      file.data,
      (loadedImg) => {
        // Prepare the source image ONCE
        prepareSourceImage(loadedImg);
        processDither();
      },
      (err) => {
        // Error callback
        console.error("Error loading image:", err);
        alert("Failed to load image. Please try a different file.");
      }
    );
  } else {
    alert("Please select a valid image file (PNG, JPG, GIF, etc.).");
  }
}

function prepareSourceImage(img) {
  // Scale image to fit within the canvas area, preserving aspect ratio
  let scaleFactor = min(width / img.width, height / img.height);

  let newW = floor(img.width * scaleFactor);
  let newH = floor(img.height * scaleFactor);

  img.resize(newW, newH);
  // DO NOT convert to gray anymore, we need the color data.
  sourceImg = img;
  // Reset cached adjusted image when new image is loaded
  adjustedImg = null;
  lastBrightness = brightnessSlider.value();
  lastContrast = contrastSlider.value();
  // Do NOT resize the canvas. The canvas stays fixed.
}

function processDither() {
  if (!sourceImg) return;

  // Get current brightness and contrast values
  let brightness = brightnessSlider.value();
  let contrast = contrastSlider.value();

  // Only reapply brightness/contrast if values changed
  if (
    !adjustedImg ||
    brightness !== lastBrightness ||
    contrast !== lastContrast
  ) {
    adjustedImg = sourceImg.get();
    adjustedImg.loadPixels();
    applyBrightnessContrast(adjustedImg, brightness, contrast);
    lastBrightness = brightness;
    lastContrast = contrast;
  }

  // Create a copy of the adjusted image for dithering
  let baseImg = adjustedImg.get();

  // Clear canvas before drawing
  background(220);

  displayImg = baseImg; // Use the adjusted image
  let mode = algorithmSelect.value();
  let currentPalette;
  if (paletteSelect.value() === "Custom") {
    currentPalette = [duotoneColor1.color(), duotoneColor2.color()];
  } else {
    currentPalette = palettes[paletteSelect.value()];
  }
  const scaleSettings = getScaleSettings(); // includes raw step + pixel block size

  // Check if it's an ordered dither algorithm
  if (mode.startsWith("Ordered")) {
    // Extract matrix key (everything after "Ordered ")
    let matrixKey = mode.replace("Ordered ", "");
    applyOrderedDither(displayImg, currentPalette, scaleSettings, matrixKey);
  } else {
    // It's an error diffusion algorithm
    applyErrorDiffusion(displayImg, currentPalette, scaleSettings, mode);
  }

  // Center the final image on the canvas
  let x_pos = (width - displayImg.width) / 2;
  let y_pos = (height - displayImg.height) / 2;
  image(displayImg, x_pos, y_pos);
}

function applyErrorDiffusion(img, palette, scaleSettings, mode) {
  img.loadPixels();

  const blockSize = scaleSettings.blockSize; // integer pixel block size
  const cols = ceil(img.width / blockSize);
  const rows = ceil(img.height / blockSize);

  // Get the error diffusion kernel for this algorithm
  const kernel = ERROR_DIFFUSION_KERNELS[mode];
  if (!kernel) {
    console.error(`Unknown algorithm: ${mode}`);
    img.updatePixels();
    return;
  }

  // Iterate over the image in block rows/cols with serpentine scanning
  for (let row = 0; row < rows; row++) {
    let isRightToLeft = row % 2 === 1;

    for (let col = 0; col < cols; col++) {
      const blockX = isRightToLeft
        ? (cols - 1 - col) * blockSize
        : col * blockSize;
      const blockY = row * blockSize;

      const actualBlockWidth = min(blockSize, img.width - blockX);
      const actualBlockHeight = min(blockSize, img.height - blockY);

      // Sample an averaged block color to reduce banding at small scales
      let oldC = sampleBlockAverage(
        img,
        blockX,
        blockY,
        actualBlockWidth,
        actualBlockHeight
      );
      let newC = findClosestColor(oldC, palette);
      setBlockColor(
        img,
        blockX,
        blockY,
        actualBlockWidth,
        actualBlockHeight,
        newC
      );

      // Calculate the color error for each channel
      let errR = red(oldC) - red(newC);
      let errG = green(oldC) - green(newC);
      let errB = blue(oldC) - blue(newC);

      // Distribute error using the kernel
      for (let i = 0; i < kernel.length; i++) {
        let dx = kernel[i].dx * blockSize;
        let dy = kernel[i].dy * blockSize;

        // Reverse dx if scanning right-to-left
        if (isRightToLeft) {
          dx = -dx;
        }

        let weight = kernel[i].weight;

        distribute(img, blockX + dx, blockY + dy, [
          errR * weight,
          errG * weight,
          errB * weight,
        ]);
      }
    }
  }
  img.updatePixels();
}

function applyOrderedDither(img, palette, scaleSettings, matrixKey) {
  // Get the appropriate threshold matrix
  const matrixData = getOrderedMatrix(matrixKey);
  if (!matrixData) {
    console.error(`Unknown ordered matrix: ${matrixKey}`);
    return;
  }

  const bayer = matrixData.matrix;
  const bayerSize = matrixData.size;
  const divisor = matrixData.divisor;

  img.loadPixels();
  const blockSize = scaleSettings.blockSize;
  const cols = ceil(img.width / blockSize);
  const rows = ceil(img.height / blockSize);

  // Process in blocks for performance (matching error diffusion approach)
  for (let row = 0; row < rows; row++) {
    const blockY = row * blockSize;
    const actualBlockHeight = min(blockSize, img.height - blockY);

    for (let col = 0; col < cols; col++) {
      const blockX = col * blockSize;
      const actualBlockWidth = min(blockSize, img.width - blockX);

      // Sample an averaged block color to soften banding at low scales
      let oldC = sampleBlockAverage(
        img,
        blockX,
        blockY,
        actualBlockWidth,
        actualBlockHeight
      );

      // Determine which bayer value to use based on block coordinate in the pattern grid
      // This ensures the pattern tiles correctly
      let bayerX = col % bayerSize;
      let bayerY = row % bayerSize;

      // Normalize bayer value and add it to the pixel's color channels
      // This thresholding creates the patterned look
      let threshold = bayer[bayerY][bayerX] / divisor - 0.5;
      // Threshold multiplier (50) controls dithering intensity:
      // Higher values = more aggressive thresholding = sharper patterns
      const THRESHOLD_MULTIPLIER = 50;
      let adjustedC = color(
        red(oldC) + threshold * THRESHOLD_MULTIPLIER,
        green(oldC) + threshold * THRESHOLD_MULTIPLIER,
        blue(oldC) + threshold * THRESHOLD_MULTIPLIER
      );

      let newC = findClosestColor(adjustedC, palette);
      // Apply the color to the actual block size (may be smaller at edges)
      setBlockColor(
        img,
        blockX,
        blockY,
        actualBlockWidth,
        actualBlockHeight,
        newC
      );
    }
  }
  img.updatePixels();
}

// --- HELPERS ---

function getPixelColor(img, x, y) {
  let index = (x + y * img.width) * 4;
  return color(img.pixels[index], img.pixels[index + 1], img.pixels[index + 2]);
}

function setPixelColor(img, x, y, c) {
  let index = (x + y * img.width) * 4;
  img.pixels[index] = red(c);
  img.pixels[index + 1] = green(c);
  img.pixels[index + 2] = blue(c);
  img.pixels[index + 3] = alpha(c); // Respect alpha channelx
}

function setBlockColor(img, x, y, width, height, c) {
  // Support both square blocks (old API) and rectangular blocks (new API)
  const blockHeight = height !== undefined ? height : width;
  const blockWidth = width;

  for (let j = 0; j < blockHeight; j++) {
    for (let i = 0; i < blockWidth; i++) {
      let pixX = x + i;
      let pixY = y + j;
      if (pixX >= 0 && pixY >= 0 && pixX < img.width && pixY < img.height) {
        setPixelColor(img, pixX, pixY, c);
      }
    }
  }
}

function sampleBlockAverage(img, x, y, width, height) {
  // Compute average color of a block so dithering uses a representative value
  // Support both square blocks (old API) and rectangular blocks (new API)
  const blockHeight = height !== undefined ? height : width;
  const blockWidth = width;

  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let sumA = 0;
  let count = 0;

  for (let j = 0; j < blockHeight; j++) {
    for (let i = 0; i < blockWidth; i++) {
      let px = x + i;
      let py = y + j;
      if (px < 0 || px >= img.width || py < 0 || py >= img.height) continue;
      let idx = (px + py * img.width) * 4;
      sumR += img.pixels[idx];
      sumG += img.pixels[idx + 1];
      sumB += img.pixels[idx + 2];
      sumA += img.pixels[idx + 3];
      count++;
    }
  }

  if (count === 0) return color(0);
  return color(sumR / count, sumG / count, sumB / count, sumA / count);
}

function distribute(img, x, y, errRGB) {
  // It now correctly takes 'img' as a parameter
  // Boundary check
  if (x < 0 || x >= img.width || y < 0 || y >= img.height) return;

  let index = (x + y * img.width) * 4;

  // Add error to each channel
  img.pixels[index] += errRGB[0];
  img.pixels[index + 1] += errRGB[1];
  img.pixels[index + 2] += errRGB[2];
}

function findClosestColor(c, palette) {
  let closest = color(0);
  let min_dist = Infinity;

  for (let i = 0; i < palette.length; i++) {
    let pal_c = palette[i];

    // Perceptually-weighted color distance (approximates human vision)
    // Human eyes are most sensitive to green, then red, then blue
    let d =
      pow(red(c) - red(pal_c), 2) * 0.3 +
      pow(green(c) - green(pal_c), 2) * 0.59 +
      pow(blue(c) - blue(pal_c), 2) * 0.11;

    if (d < min_dist) {
      min_dist = d;
      closest = pal_c;
    }
  }
  return closest;
}

function getScaleSettings() {
  // Integer-only scale; clamp to supported range
  const raw = parseInt(scaleInput.value(), 10);
  const clamped = constrain(isNaN(raw) ? 2 : raw, 1, 12);
  return {
    step: clamped,
    blockSize: clamped,
  };
}

function getOrderedMatrix(key) {
  return ORDERED_MATRICES[key] || null;
}

function generateTimestamp() {
  return (
    nf(year(), 4) +
    nf(month(), 2) +
    nf(day(), 2) +
    "_" +
    nf(hour(), 2) +
    nf(minute(), 2) +
    nf(second(), 2)
  );
}

function applyBrightnessContrast(img, brightness, contrast) {
  img.loadPixels();
  for (let i = 0; i < img.pixels.length; i += 4) {
    let r = img.pixels[i];
    let g = img.pixels[i + 1];
    let b = img.pixels[i + 2];

    // Apply contrast first
    // The formula moves the value away from or towards the center (128)
    r = (r - 128) * contrast + 128;
    g = (g - 128) * contrast + 128;
    b = (b - 128) * contrast + 128;

    // Then apply brightness
    r += brightness;
    g += brightness;
    b += brightness;

    // Clamp values to the valid 0-255 range
    img.pixels[i] = constrain(r, 0, 255);
    img.pixels[i + 1] = constrain(g, 0, 255);
    img.pixels[i + 2] = constrain(b, 0, 255);
  }
  img.updatePixels();
}

function exportImage() {
  if (!displayImg) {
    alert("Please load and process an image first!");
    return;
  }

  try {
    // Generate filename with algorithm info
    let algoName = algorithmSelect.value().replace(/\s+/g, "-");
    let paletteName = paletteSelect
      .value()
      .replace(/\s+/g, "-")
      .replace("&", "and");
    let timestamp = generateTimestamp();
    let filename = `dithered_${algoName}_${paletteName}_${timestamp}.png`;

    // Save the image
    save(displayImg, filename);
  } catch (err) {
    console.error("Error exporting image:", err);
    alert("Failed to export image. Please try again.");
  }
}

function exportSVG() {
  if (!displayImg) {
    alert("Please load and process an image first!");
    return;
  }

  try {
    displayImg.loadPixels();

    const scale = max(1, getScaleSettings().blockSize);
    const w = displayImg.width;
    const h = displayImg.height;

    // Build compact SVG by collapsing horizontal runs of the same color
    const rects = [];
    for (let y = 0; y < h; y += scale) {
      const rectHeight = min(scale, h - y);
      for (let x = 0; x < w; ) {
        const idx = (x + y * w) * 4;
        const r = displayImg.pixels[idx];
        const g = displayImg.pixels[idx + 1];
        const b = displayImg.pixels[idx + 2];

        let run = scale;
        while (x + run < w && colorsMatchAt(displayImg, x + run, y, r, g, b)) {
          run += scale;
        }
        const rectWidth = min(run, w - x);
        const step = rectWidth;

        // Skip white to avoid bloating the SVG with background rectangles
        if (!(r === 255 && g === 255 && b === 255)) {
          rects.push(
            `<rect x="${x}" y="${y}" width="${rectWidth}" height="${rectHeight}" fill="rgb(${r},${g},${b})" />`
          );
        }
        x += step;
      }
    }

    let algoName = algorithmSelect.value().replace(/\s+/g, "-");
    let paletteName = paletteSelect
      .value()
      .replace(/\s+/g, "-")
      .replace("&", "and");
    let timestamp = generateTimestamp();
    let filename = `dithered_${algoName}_${paletteName}_${timestamp}.svg`;

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${rects.join(
      ""
    )}</svg>`;
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const anchor = createA(url, filename);
    anchor.attribute("download", filename);
    anchor.hide();
    anchor.elt.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      anchor.remove();
    }, 0);
  } catch (err) {
    console.error("Error exporting SVG:", err);
    alert("Failed to export SVG. Please try again.");
  }
}

function colorsMatchAt(img, x, y, r, g, b) {
  const idx = (x + y * img.width) * 4;
  return (
    img.pixels[idx] === r &&
    img.pixels[idx + 1] === g &&
    img.pixels[idx + 2] === b
  );
}

function windowResized() {
  resizeCanvas(windowWidth - panelWidth, windowHeight);

  // Update side panel height
  let sidePanel = select("div");
  if (sidePanel) {
    sidePanel.size(panelWidth, windowHeight);
  }

  // Redraw the current image if one exists
  if (displayImg) {
    background(220);
    let x_pos = (width - displayImg.width) / 2;
    let y_pos = (height - displayImg.height) / 2;
    image(displayImg, x_pos, y_pos);
  } else {
    // Redraw placeholder text
    background(220);
    textAlign(CENTER, CENTER);
    textSize(20);
    fill(50);
    text("Upload an image first from the side panel.", width / 2, height / 2);
  }
}
