/* AISIA-Lab: AI-Powered Civil Engineering Virtual Lab */
/* network.js: Neural Network Visualizer and Training Engine */

class AINetworkVisualizer {
  constructor(canvasId) {
    this.canvas = null;
    this.ctx = null;
    this.canvasId = canvasId;
    this.isTraining = false;
    this.epoch = 0;
    this.maxEpochs = 200;
    this.trainingProgress = 0;
    this.lossHistory = [];
    this.accuracyHistory = [];
    this.particles = [];
    this.trained = false;

    // Define Neural Network structure: node positions
    this.layers = [4, 5, 4, 3]; // Input, Hidden 1, Hidden 2, Output
    this.nodes = []; // coords of all nodes
  }

  init() {
    this.canvas = document.getElementById(this.canvasId);
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this.resizeCanvas();
    this.buildNetworkLayout();
    
    // Set up window resize listener
    window.addEventListener('resize', () => {
      this.resizeCanvas();
      this.buildNetworkLayout();
    });
  }

  resizeCanvas() {
    if (!this.canvas) return;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    this.canvas.width = rect.width;
    this.canvas.height = rect.height || 260;
  }

  buildNetworkLayout() {
    if (!this.canvas) return;
    this.nodes = [];
    const w = this.canvas.width;
    const h = this.canvas.height;
    const layerSpacing = w / (this.layers.length + 1);

    this.layers.forEach((numNodes, layerIndex) => {
      const x = layerSpacing * (layerIndex + 1);
      const nodeSpacing = h / (numNodes + 1);
      const layerNodes = [];

      for (let i = 0; i < numNodes; i++) {
        const y = nodeSpacing * (i + 1);
        layerNodes.push({ x, y, activation: 0.1 });
      }
      this.nodes.push(layerNodes);
    });
  }

  /**
   * Triggers the interactive mock neural net training sequence
   */
  startTraining(onEpoch, onComplete) {
    if (this.isTraining) return;
    this.isTraining = true;
    this.epoch = 0;
    this.lossHistory = [];
    this.accuracyHistory = [];
    this.trained = false;

    const runEpoch = () => {
      if (this.epoch >= this.maxEpochs) {
        this.isTraining = false;
        this.trained = true;
        if (onComplete) onComplete();
        return;
      }

      this.epoch++;
      
      // Simulate exponential loss decay: L = 0.8 * exp(-epoch/50) + 0.02
      const loss = 0.8 * Math.exp(-this.epoch / 45) + 0.02 + (Math.random() - 0.5) * 0.01;
      const finalLoss = parseFloat(Math.max(0.01, loss).toFixed(4));
      
      // Simulate validation accuracy: Acc = 50 + 48 * (1 - exp(-epoch/40))
      const acc = 50 + 48.5 * (1 - Math.exp(-this.epoch / 35)) + (Math.random() - 0.5) * 0.5;
      const finalAcc = parseFloat(Math.min(99.6, acc).toFixed(2));

      this.lossHistory.push(finalLoss);
      this.accuracyHistory.push(finalAcc);

      // Spawn particles flowing through network layers during training
      this.spawnTrainingParticles();

      if (onEpoch) {
        onEpoch(this.epoch, finalLoss, finalAcc);
      }

      setTimeout(runEpoch, 20); // 20ms per epoch -> ~4s total training time
    };

    runEpoch();
    this.animate();
  }

  spawnTrainingParticles() {
    const isBackprop = Math.random() > 0.5;
    const isLight = document.body.classList.contains('light-theme');

    for (let l = 0; l < this.layers.length - 1; l++) {
      const fromLayer = isBackprop ? l + 1 : l;
      const toLayer = isBackprop ? l : l + 1;

      // Select random nodes to connect
      const fromNodeIdx = Math.floor(Math.random() * this.layers[fromLayer]);
      const toNodeIdx = Math.floor(Math.random() * this.layers[toLayer]);

      const n1 = this.nodes[fromLayer][fromNodeIdx];
      const n2 = this.nodes[toLayer][toNodeIdx];

      this.particles.push({
        x: n1.x,
        y: n1.y,
        targetX: n2.x,
        targetY: n2.y,
        progress: 0,
        speed: 0.05 + Math.random() * 0.03,
        color: isBackprop ? 'rgba(124, 58, 237, 0.8)' : 'rgba(37, 99, 235, 0.8)' // purple = backprop, blue = forward
      });
    }
  }

  animate() {
    if (!this.ctx || !this.canvas) return;

    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const isLight = document.body.classList.contains('light-theme');

    // Draw Synapses (layer connections)
    for (let l = 0; l < this.nodes.length - 1; l++) {
      const layer1 = this.nodes[l];
      const layer2 = this.nodes[l+1];

      layer1.forEach((n1) => {
        layer2.forEach((n2) => {
          this.ctx.beginPath();
          this.ctx.moveTo(n1.x, n1.y);
          this.ctx.lineTo(n2.x, n2.y);
          
          // Neural network link colors: pulse brighter if training
          let alpha = 0.08;
          if (this.isTraining) {
            alpha = 0.12 + Math.sin(Date.now() / 150) * 0.04;
          } else if (this.trained) {
            alpha = 0.15;
          }
          
          this.ctx.strokeStyle = isLight ? `rgba(15, 23, 42, ${alpha * 1.5})` : `rgba(255, 255, 255, ${alpha})`;
          this.ctx.lineWidth = 1;
          this.ctx.stroke();
        });
      });
    }

    // Update & Draw Flow Particles
    this.particles = this.particles.filter(p => {
      p.progress += p.speed;
      p.x = p.x + (p.targetX - p.x) * p.speed;
      p.y = p.y + (p.targetY - p.y) * p.speed;

      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
      this.ctx.fillStyle = p.color;
      this.ctx.fill();

      return p.progress < 1.0;
    });

    // Feed forward visual pulses if healthy/damage detected
    if (!this.isTraining && this.trained && Math.random() < 0.1) {
      // Spawn simple forward sweep
      const startL = 0;
      const startNode = Math.floor(Math.random() * this.layers[0]);
      const nextNode = Math.floor(Math.random() * this.layers[1]);
      const n1 = this.nodes[startL][startNode];
      const n2 = this.nodes[startL+1][nextNode];
      this.particles.push({
        x: n1.x,
        y: n1.y,
        targetX: n2.x,
        targetY: n2.y,
        progress: 0,
        speed: 0.06,
        color: isLight ? 'rgba(37, 99, 235, 0.6)' : 'rgba(37, 99, 235, 0.4)'
      });
    }

    // Draw Nodes
    this.nodes.forEach((layer, layerIndex) => {
      layer.forEach((node, nodeIndex) => {
        this.ctx.beginPath();
        this.ctx.arc(node.x, node.y, 7, 0, Math.PI * 2);
        
        let fillColor = isLight ? '#f1f5f9' : '#1e293b';
        let strokeColor = isLight ? '#cbd5e1' : '#475569';
        let glowColor = 'transparent';
        let glowSize = 0;

        if (this.isTraining) {
          // Flash nodes randomly during training
          if (Math.random() < 0.3) {
            fillColor = isLight ? 'rgba(37, 99, 235, 0.4)' : 'rgba(37, 99, 235, 0.6)';
            strokeColor = 'var(--accent-primary)';
            glowColor = 'rgba(37, 99, 235, 0.3)';
            glowSize = 8;
          }
        } else if (this.trained) {
          // Highlight nodes based on activity
          if (layerIndex === 0) {
            // Inputs: Primary activation
            fillColor = isLight ? '#ffffff' : '#0f172a';
            strokeColor = 'var(--accent-primary)';
            glowColor = 'rgba(37, 99, 235, 0.2)';
            glowSize = 6;
          } else if (layerIndex === this.nodes.length - 1) {
            // Outputs: maps to classification
            const activeOutputIdx = window.activeAIClassificationIndex || 0;
            if (nodeIndex === activeOutputIdx) {
              if (nodeIndex === 0) { // Healthy
                fillColor = isLight ? '#d1fae5' : '#064e3b';
                strokeColor = 'var(--status-healthy)';
                glowColor = 'rgba(16, 185, 129, 0.3)';
                glowSize = 10;
              } else if (nodeIndex === 1) { // Warning
                fillColor = isLight ? '#fef3c7' : '#78350f';
                strokeColor = 'var(--status-warning)';
                glowColor = 'rgba(245, 158, 11, 0.3)';
                glowSize = 10;
              } else { // Critical
                fillColor = isLight ? '#fee2e2' : '#7f1d1d';
                strokeColor = 'var(--status-critical)';
                glowColor = 'rgba(239, 68, 68, 0.3)';
                glowSize = 10;
              }
            }
          } else {
            // Hidden layers: Purple activation
            fillColor = isLight ? '#ffffff' : '#0f172a';
            strokeColor = 'var(--accent-purple)';
            glowColor = 'rgba(124, 58, 237, 0.15)';
            glowSize = 5;
          }
        }

        // Apply shadow/glow
        if (glowSize > 0) {
          this.ctx.shadowBlur = glowSize;
          this.ctx.shadowColor = glowColor;
        } else {
          this.ctx.shadowBlur = 0;
        }

        this.ctx.fillStyle = fillColor;
        this.ctx.fill();
        this.ctx.shadowBlur = 0; // reset
        this.ctx.strokeStyle = strokeColor;
        this.ctx.lineWidth = 1.8;
        this.ctx.stroke();

        // Node labels
        this.ctx.fillStyle = isLight ? '#475569' : '#94a3b8';
        if (layerIndex === this.nodes.length - 1) {
          this.ctx.font = '10px Inter';
          let txt = '';
          if (nodeIndex === 0) txt = 'HEALTHY';
          else if (nodeIndex === 1) txt = 'DISTRESSED';
          else if (nodeIndex === 2) txt = 'CRITICAL';
          
          this.ctx.fillText(txt, node.x + 14, node.y + 3.5);
        }
        
        if (layerIndex === 0) {
          this.ctx.font = '10px Inter';
          let txt = '';
          if (nodeIndex === 0) txt = 'EMI Spec';
          else if (nodeIndex === 1) txt = 'RMSD';
          else if (nodeIndex === 2) txt = 'Geo Depth';
          else if (nodeIndex === 3) txt = 'Strut Load';
          
          this.ctx.fillText(txt, node.x - 65, node.y + 3.5);
        }
      });
    });

    if (this.isTraining || this.particles.length > 0) {
      requestAnimationFrame(() => this.animate());
    }
  }

  /**
   * Run diagnosis on raw sensor input
   */
  classify(rmsd, structuralFS) {
    if (!this.trained) return { status: 'Untrained', label: 'AI Model Offline', index: -1 };

    let classificationIndex = 0;
    let label = 'Healthy Structure / Steady State';
    let status = 'healthy';
    let rec = 'Standard telemetric logs running. No physical distress detected. Maintain routine visual inspections.';

    if (rmsd >= 15.0 || structuralFS <= 1.25) {
      classificationIndex = 2; // Critical
      status = 'critical';
      label = 'CRITICAL STRUCTURAL HAZARD';
      rec = 'IMMEDIATE SITE SAFETY EMERGENCY! Extreme impedance shift / low factor of safety. Stop excavation immediately. De-surcharge excavation perimeter, preload struts, and execute urgent non-destructive visual checks.';
    } else if (rmsd >= 5.0 || structuralFS < 1.7) {
      classificationIndex = 1; // Warning
      status = 'warning';
      label = 'Structural Yield Warning / Joint Slippage';
      rec = 'Elevated structural risk. Conduct digital level survey and inspect physical sensor nodes for slippage. Increase monitoring sweep frequency to 1 hour.';
    }

    // Set globally for animation checks
    window.activeAIClassificationIndex = classificationIndex;
    
    // Trigger redraw
    this.buildNetworkLayout();
    this.animate();

    return {
      status,
      label,
      index: classificationIndex,
      recommendation: rec
    };
  }
}

// Export class globally
window.AINetworkVisualizer = AINetworkVisualizer;
