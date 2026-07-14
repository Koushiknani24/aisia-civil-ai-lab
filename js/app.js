/* AISIA-Lab: AI-Powered Civil Engineering Virtual Lab */
/* app.js: Core Controller and UI Coordinator */

document.addEventListener('DOMContentLoaded', () => {
  // Initialize Lucide Icons
  lucide.createIcons();

  // App state
  const state = {
    activeTab: 'emi-lab',
    emi: {
      material: 'concrete',
      damageType: 'crack',
      damageSeverity: 0,
      damageDistance: 1.5,
      frequencies: [],
      baselineG: [],
      currentG: [],
      rmsd: 0.0,
      status: 'NOMINAL'
    },
    excavation: {
      stage: 1,
      soilType: 'soft_clay',
      surcharge: 20,
      data: null
    },
    ai: {
      trained: false,
      epoch: 0,
      loss: null,
      accuracy: null
    },
    selectedMapNode: 'PZT-S1'
  };

  // Chart instances
  let emiChart = null;
  let wallChart = null;
  let settlementChart = null;
  let aiChart = null;
  let mapMiniChart = null;

  // AI Visualizer instance
  const aiVisualizer = new AINetworkVisualizer('network-canvas');

  // DOM Elements
  const tabLinks = document.querySelectorAll('.nav-item');
  const tabPanes = document.querySelectorAll('.tab-pane');
  const tabTitle = document.getElementById('current-tab-title');

  // Form elements - EMI Lab
  const emiMaterialRadios = document.querySelectorAll('input[name="emi-material"]');
  const emiDmgTypeRadios = document.querySelectorAll('input[name="emi-dmg-type"]');
  const emiDmgSeveritySlider = document.getElementById('slider-dmg-severity');
  const emiDmgSeverityVal = document.getElementById('val-dmg-severity');
  const emiSensorDistSlider = document.getElementById('slider-sensor-dist');
  const emiSensorDistVal = document.getElementById('val-sensor-dist');
  const btnRunSweep = document.getElementById('btn-run-sweep');

  // Form elements - Excavation
  const selectSoilProfile = document.getElementById('select-soil-profile');
  const sliderSurcharge = document.getElementById('slider-surcharge');
  const valSurcharge = document.getElementById('val-surcharge');
  const excavationStageRadios = document.querySelectorAll('input[name="excavation-stage"]');

  // Form elements - AI Studio
  const btnTrainAI = document.getElementById('btn-train-ai');

  // 1. ROUTING & TAB NAVIGATION
  tabLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const tabId = link.getAttribute('data-tab');
      switchTab(tabId);
    });
  });

  function switchTab(tabId) {
    state.activeTab = tabId;
    
    // Update menu UI
    tabLinks.forEach(item => item.classList.remove('active'));
    document.querySelector(`.nav-item[data-tab="${tabId}"]`).classList.add('active');

    // Update Panes
    tabPanes.forEach(pane => pane.classList.remove('active'));
    const activePane = document.getElementById(tabId === 'theory-tab' ? 'theory-tab' : tabId);
    if (activePane) activePane.classList.add('active');

    // Update Header
    let title = 'Electromechanical Impedance (EMI) Laboratory';
    if (tabId === 'excavation-tab') title = 'Deep Excavation Telemetry & Retaining Wall Inclinometers';
    else if (tabId === 'ai-studio') title = 'AISIA AI Diagnostic Neural Studio';
    else if (tabId === 'network-map') title = 'Underground Station Box Sensor Topology Map';
    else if (tabId === 'theory-tab') title = 'Scientific Reference and Governing Formulas';
    tabTitle.textContent = title;

    // Specific tab triggers
    if (tabId === 'ai-studio') {
      setTimeout(() => {
        aiVisualizer.resizeCanvas();
        aiVisualizer.buildNetworkLayout();
        aiVisualizer.animate();
      }, 50);
    } else if (tabId === 'excavation-tab') {
      setTimeout(() => {
        drawExcavationProfile();
      }, 50);
    } else if (tabId === 'network-map') {
      updateMapSelectedNodeUI(state.selectedMapNode);
    }
  }

  // 2. EMI SPECTROSCOPY SIMULATOR (TAB 1)
  function initEMIChart() {
    const ctx = document.getElementById('emi-chart').getContext('2d');
    
    // Chart configurations
    emiChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: [],
        datasets: [
          {
            label: 'Baseline Signature (Healthy)',
            data: [],
            borderColor: 'rgba(148, 163, 184, 0.4)',
            borderWidth: 2,
            borderDash: [5, 5],
            pointRadius: 0,
            fill: false
          },
          {
            label: 'Current Telemetry (Swept)',
            data: [],
            borderColor: 'rgba(6, 182, 212, 1)',
            borderWidth: 2.5,
            pointRadius: 0,
            fill: false,
            shadowColor: 'rgba(6, 182, 212, 0.3)',
            shadowBlur: 10
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            labels: { color: '#94a3b8', font: { family: 'Outfit' } }
          }
        },
        scales: {
          x: {
            title: { display: true, text: 'Frequency (kHz)', color: '#94a3b8' },
            ticks: { color: '#64748b', maxTicksLimit: 12 },
            grid: { color: 'rgba(255, 255, 255, 0.05)' }
          },
          y: {
            title: { display: true, text: 'Conductance G (mS)', color: '#94a3b8' },
            ticks: { color: '#64748b' },
            grid: { color: 'rgba(255, 255, 255, 0.05)' }
          }
        }
      }
    });
  }

  function updateEMISweep() {
    // Collect settings
    const material = document.querySelector('input[name="emi-material"]:checked').value;
    const damageType = document.querySelector('input[name="emi-dmg-type"]:checked').value;
    const damageSeverity = parseInt(emiDmgSeveritySlider.value);
    const damageDistance = parseFloat(emiSensorDistSlider.value);

    // Call physics simulator
    const result = window.emiSimulator.generateEMICurves(material, damageType, damageSeverity, damageDistance);

    // Store state
    state.emi.frequencies = result.frequencies;
    state.emi.baselineG = result.baselineG;
    state.emi.currentG = result.currentG;
    state.emi.rmsd = result.rmsd;
    
    // Evaluate status
    let statusText = 'NOMINAL';
    let statusClass = 'healthy';
    if (result.rmsd >= 15.0) {
      statusText = 'CRITICAL FAILURE RISK';
      statusClass = 'critical';
    } else if (result.rmsd >= 5.0) {
      statusText = 'WARNING / ANOMALY';
      statusClass = 'warning';
    } else if (result.rmsd >= 2.0) {
      statusText = 'MINOR DRIFT';
      statusClass = 'info';
    }
    
    state.emi.status = statusText;

    // Update Telemetry Elements
    const telemetryRMSD = document.getElementById('telemetry-rmsd');
    const telemetryStatus = document.getElementById('telemetry-integrity-status');
    const badgeRMSD = document.getElementById('badge-rmsd-index');

    telemetryRMSD.textContent = `${result.rmsd.toFixed(2)}%`;
    telemetryRMSD.className = `telemetry-value ${statusClass}`;

    telemetryStatus.textContent = statusText;
    telemetryStatus.className = `telemetry-value ${statusClass}`;

    badgeRMSD.textContent = `RMSD: ${result.rmsd.toFixed(2)}%`;
    
    if (statusClass === 'healthy') {
      badgeRMSD.style.borderColor = 'rgba(16, 185, 129, 0.3)';
      badgeRMSD.style.color = 'var(--status-healthy)';
      badgeRMSD.style.background = 'rgba(16, 185, 129, 0.08)';
    } else if (statusClass === 'warning') {
      badgeRMSD.style.borderColor = 'rgba(245, 158, 11, 0.3)';
      badgeRMSD.style.color = 'var(--status-warning)';
      badgeRMSD.style.background = 'rgba(245, 158, 11, 0.08)';
    } else {
      badgeRMSD.style.borderColor = 'rgba(239, 68, 68, 0.3)';
      badgeRMSD.style.color = 'var(--status-critical)';
      badgeRMSD.style.background = 'rgba(239, 68, 68, 0.08)';
    }

    // Update Chart
    emiChart.data.labels = result.frequencies;
    emiChart.data.datasets[0].data = result.baselineG;
    emiChart.data.datasets[1].data = result.currentG;
    emiChart.update();

    // Visual Sandbox updates
    const sandboxMaterial = document.getElementById('sandbox-material');
    sandboxMaterial.className = `material-block material-${material}`;

    const visualCrack = document.getElementById('visual-crack-element');
    const stressGlow = document.getElementById('stress-glow-element');

    if (damageSeverity > 0) {
      visualCrack.style.opacity = damageSeverity / 100;
      visualCrack.style.width = `${Math.max(2, 6 * (damageSeverity / 100))}px`;
      visualCrack.style.height = `${Math.max(10, 45 * (damageSeverity / 100))}px`;
      
      // Calculate visual crack position based on distance (0.1m near, 10.0m far)
      const offsetPercent = 50 + (damageDistance * 4.5); // shift right as distance increases
      visualCrack.style.left = `${offsetPercent}%`;
      
      // Highlight mechanical stress area
      stressGlow.style.opacity = (damageSeverity / 100) * 0.8;
      stressGlow.style.left = `${offsetPercent - 15}%`;
    } else {
      visualCrack.style.opacity = 0;
      stressGlow.style.opacity = 0;
    }

    // Run AI Classification real-time update if AI is online
    if (aiVisualizer.trained) {
      const diagnosis = aiVisualizer.classify(state.emi.rmsd, state.excavation.data ? state.excavation.data.structuralFS : 3.0);
      updateAIDiagnosisReport(diagnosis);
    }
  }

  // Bind sliders & controls in sweep lab
  function bindEMIControls() {
    emiDmgSeveritySlider.addEventListener('input', () => {
      emiDmgSeverityVal.textContent = `${emiDmgSeveritySlider.value}%`;
      updateEMISweep();
    });

    emiSensorDistSlider.addEventListener('input', () => {
      emiSensorDistVal.textContent = `${emiSensorDistSlider.value}m`;
      updateEMISweep();
    });

    emiMaterialRadios.forEach(r => r.addEventListener('change', updateEMISweep));
    emiDmgTypeRadios.forEach(r => r.addEventListener('change', updateEMISweep));

    btnRunSweep.addEventListener('click', () => {
      const sandboxBlock = document.querySelector('.material-block');
      sandboxBlock.classList.add('sweeping');
      btnRunSweep.disabled = true;
      btnRunSweep.classList.add('btn-secondary');

      setTimeout(() => {
        sandboxBlock.classList.remove('sweeping');
        btnRunSweep.disabled = false;
        btnRunSweep.classList.remove('btn-secondary');
        updateEMISweep();
      }, 1200);
    });
  }


  // 3. DEEP EXCAVATION SIMULATOR (TAB 2)
  function initExcavationCharts() {
    // 1. Wall Deflection Chart
    const ctxWall = document.getElementById('wall-deflection-chart').getContext('2d');
    wallChart = new Chart(ctxWall, {
      type: 'line',
      data: {
        datasets: [{
          label: 'Wall Deflection Profile',
          data: [],
          borderColor: 'rgba(6, 182, 212, 1)',
          borderWidth: 2.5,
          pointRadius: 1,
          fill: false
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        parsing: {
          xAxisKey: 'deflection',
          yAxisKey: 'depth'
        },
        plugins: { legend: { display: false } },
        scales: {
          x: {
            title: { display: true, text: 'Deflection (mm)', color: '#94a3b8' },
            ticks: { color: '#64748b' },
            grid: { color: 'rgba(255, 255, 255, 0.05)' },
            suggestedMax: 150
          },
          y: {
            title: { display: true, text: 'Depth (m)', color: '#94a3b8' },
            ticks: { color: '#64748b' },
            grid: { color: 'rgba(255, 255, 255, 0.05)' },
            reverse: true, // Ground level is at top (0)
            suggestedMax: 35
          }
        }
      }
    });

    // 2. Settlement Chart
    const ctxSettlement = document.getElementById('settlement-chart').getContext('2d');
    settlementChart = new Chart(ctxSettlement, {
      type: 'line',
      data: {
        datasets: [{
          label: 'Ground Surface Settlement',
          data: [],
          borderColor: 'rgba(168, 85, 247, 1)',
          borderWidth: 2,
          pointRadius: 0,
          fill: true,
          backgroundColor: 'rgba(168, 85, 247, 0.05)'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        parsing: {
          xAxisKey: 'distance',
          yAxisKey: 'settlement'
        },
        plugins: { legend: { display: false } },
        scales: {
          x: {
            title: { display: true, text: 'Distance from Wall (m)', color: '#94a3b8' },
            ticks: { color: '#64748b' },
            grid: { color: 'rgba(255, 255, 255, 0.05)' }
          },
          y: {
            title: { display: true, text: 'Settlement (mm)', color: '#94a3b8' },
            ticks: { color: '#64748b' },
            grid: { color: 'rgba(255, 255, 255, 0.05)' },
            reverse: true // settle downward
          }
        }
      }
    });
  }

  function updateExcavationSimulation() {
    const soilType = selectSoilProfile.value;
    const surcharge = parseInt(sliderSurcharge.value);
    const stage = parseInt(document.querySelector('input[name="excavation-stage"]:checked').value);

    // Call geotechnical simulator
    const result = window.excavationSimulator.simulateStage(stage, soilType, surcharge);
    state.excavation.data = result;

    // Update geotechnical telemetry display
    const telemetryBasal = document.getElementById('telemetry-basal-fs');
    const telemetryMaxDeflect = document.getElementById('telemetry-max-deflect');
    const headerGeotechFS = document.getElementById('header-geotech-fs');

    telemetryBasal.textContent = result.basalHeaveFS.toFixed(2);
    telemetryMaxDeflect.textContent = `${result.maxDeflectionVal.toFixed(1)} mm`;

    // Apply colored warnings based on safety factors
    const fsClass = result.structuralFS < 1.3 ? 'critical' : result.structuralFS < 1.8 ? 'warning' : 'healthy';
    
    headerGeotechFS.textContent = result.structuralFS.toFixed(2);
    headerGeotechFS.className = `telemetry-value-short ${fsClass}`;
    
    telemetryBasal.className = `telemetry-value ${result.basalHeaveFS < 1.5 ? 'critical' : result.basalHeaveFS < 2.0 ? 'warning' : 'healthy'}`;
    telemetryMaxDeflect.className = `telemetry-value ${result.maxDeflectionVal > 80 ? 'critical' : result.maxDeflectionVal > 40 ? 'warning' : 'healthy'}`;

    // Update charts data
    wallChart.data.datasets[0].data = result.wallDeflectionProfile;
    wallChart.update();

    settlementChart.data.datasets[0].data = result.settlementProfile;
    settlementChart.update();

    // Update strut loading texts & PZT telemetry badges
    const struts = ['S1', 'S2', 'S3'];
    struts.forEach((strut, index) => {
      const forceEl = document.getElementById(`telemetry-${strut.toLowerCase()}-force`);
      const badgeEl = document.getElementById(`badge-${strut.toLowerCase()}-rmsd`);
      const isActive = result.activeStruts[index];

      if (isActive) {
        const force = result.strutForces[index];
        const rmsd = result.sensorTelemetry[`PZT_${strut}`];
        
        forceEl.textContent = `${force.toFixed(0)} kN`;
        badgeEl.textContent = `RMSD: ${rmsd.toFixed(1)}%`;
        
        // Strut indicator color
        let statusClass = 'healthy';
        if (rmsd >= 15.0) {
          statusClass = 'critical';
          badgeEl.className = 'badge-asia critical';
        } else if (rmsd >= 5.0) {
          statusClass = 'warning';
          badgeEl.className = 'badge-asia warning';
        } else {
          badgeEl.className = 'badge-asia';
          badgeEl.style.borderColor = 'rgba(6,182,212,0.3)';
          badgeEl.style.color = 'var(--accent-cyan)';
          badgeEl.style.background = 'rgba(6,182,212,0.08)';
        }
        
        forceEl.className = `telemetry-value ${statusClass}`;
      } else {
        forceEl.textContent = 'INACTIVE';
        forceEl.className = 'telemetry-value';
        badgeEl.textContent = 'OFFLINE';
        badgeEl.className = 'badge-asia';
        badgeEl.style.borderColor = 'var(--card-border)';
        badgeEl.style.color = 'var(--text-muted)';
        badgeEl.style.background = 'rgba(255,255,255,0.02)';
      }
    });

    // Redraw 2D profile rendering
    drawExcavationProfile();

    // Trigger AI Diagnostic real-time updates if AI is online
    if (aiVisualizer.trained) {
      // Map excavation values to AI diagnostic
      // S3 or S2 sensor RMSD is the highest representation of stress
      const currentHighestRMSD = Math.max(
        result.sensorTelemetry.PZT_S1,
        result.sensorTelemetry.PZT_S2,
        result.sensorTelemetry.PZT_S3
      );
      
      const diagnosis = aiVisualizer.classify(currentHighestRMSD, result.structuralFS);
      updateAIDiagnosisReport(diagnosis);
    }
  }

  function drawExcavationProfile() {
    const canvas = document.getElementById('excavation-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    // Set width and height
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height || 480;

    const w = canvas.width;
    const h = canvas.height;
    
    ctx.clearRect(0, 0, w, h);

    const stage = state.excavation.data ? state.excavation.data.excavationDepth : 5;
    const wallDeflect = state.excavation.data ? state.excavation.data.wallDeflectionProfile : [];
    const activeStruts = state.excavation.data ? state.excavation.data.activeStruts : [true, false, false];
    
    // Mapping scale coordinates
    // Depth 0 to 35m mapped to Y from 40 to h-40
    const depthToY = (d) => 40 + (d / 35.0) * (h - 80);
    // X center of subway box
    const xLeftWall = w * 0.28;
    const xRightWall = w * 0.72;

    // Draw Soil Background
    // Soil layer 1: Soft clay (0 to 18m)
    ctx.fillStyle = '#1c1e28'; // Dark charcoal clay
    ctx.fillRect(0, depthToY(0), w, depthToY(18) - depthToY(0));
    
    // Soil layer 2: Stiff clay (18 to 35m)
    ctx.fillStyle = '#141720'; // darker slate
    ctx.fillRect(0, depthToY(18), w, depthToY(35) - depthToY(18));

    // Draw Excavated Area (cut out soil between walls down to excavation stage depth)
    ctx.fillStyle = '#0b0f19'; // empty dark void
    ctx.fillRect(xLeftWall, depthToY(0), xRightWall - xLeftWall, depthToY(stage) - depthToY(0));

    // Soil layer labels
    ctx.fillStyle = 'var(--text-muted)';
    ctx.font = '9px Outfit';
    ctx.fillText('Soft Marine Clay (-0.0m to -18.0m)', 10, depthToY(8));
    ctx.fillText('Stiff Old Alluvium (-18.0m to -35.0m)', 10, depthToY(26));

    // Draw Ground surface settlement visual lines behind walls
    if (state.excavation.data) {
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.4)';
      ctx.lineWidth = 1.5;
      
      // Left side settlement profile
      ctx.beginPath();
      state.excavation.data.settlementProfile.forEach(p => {
        const x = xLeftWall - p.distance * 3;
        const y = depthToY(0) + p.settlement * 0.8; // scale settlement visually
        if (x > 0) {
          if (p.distance === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      });
      ctx.stroke();

      // Right side settlement profile
      ctx.beginPath();
      state.excavation.data.settlementProfile.forEach(p => {
        const x = xRightWall + p.distance * 3;
        const y = depthToY(0) + p.settlement * 0.8;
        if (x < w) {
          if (p.distance === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      });
      ctx.stroke();
    }

    // Draw Diaphragm Walls (Gray slabs)
    const drawWallOutline = (xBase, sign) => {
      ctx.beginPath();
      ctx.moveTo(xBase, depthToY(0));
      
      // Plot inclinometer deflection along wall depth
      if (wallDeflect.length > 0) {
        wallDeflect.forEach(p => {
          const y = depthToY(p.depth);
          // Scale deflection multiplier visually (1mm deflection -> 0.4px offset)
          const xOffset = p.deflection * 0.45 * sign; 
          ctx.lineTo(xBase + xOffset, y);
        });
      } else {
        ctx.lineTo(xBase, depthToY(35));
      }
      
      ctx.lineTo(xBase + (8 * sign), depthToY(35));
      ctx.lineTo(xBase + (8 * sign), depthToY(0));
      ctx.closePath();
      
      ctx.fillStyle = '#64748b';
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    };

    drawWallOutline(xLeftWall, -1); // Left wall bends outward (left, -1 sign)
    drawWallOutline(xRightWall, 1); // Right wall bends outward (right, 1 sign)

    // Draw Active Struts (cross steel frames)
    const strutDepths = [2, 9, 16];
    strutDepths.forEach((sd, index) => {
      const isActive = activeStruts[index];
      const y = depthToY(sd);
      
      ctx.beginPath();
      // Draw strut axis connecting left wall inner edge to right wall inner edge
      // Approximate walls deflections at strut depth
      let leftDeflect = 0;
      let rightDeflect = 0;
      if (wallDeflect.length > 0) {
        const idx = Math.floor(sd * 2);
        if (wallDeflect[idx]) {
          leftDeflect = wallDeflect[idx].deflection * 0.45;
          rightDeflect = wallDeflect[idx].deflection * 0.45;
        }
      }

      const x1 = xLeftWall - leftDeflect;
      const x2 = xRightWall + rightDeflect;

      ctx.moveTo(x1, y - 6);
      ctx.lineTo(x2, y - 6);
      ctx.lineTo(x2, y + 6);
      ctx.lineTo(x1, y + 6);
      ctx.closePath();

      if (isActive) {
        // Draw steel girder lattice style inside strut
        ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
        ctx.fill();
        
        // Apply stress warnings dynamically
        const force = state.excavation.data ? state.excavation.data.strutForces[index] : 0;
        const capacity = index === 0 ? 1500 : index === 1 ? 2000 : 2500;
        const loadRatio = force / capacity;
        
        let strokeColor = 'rgba(6, 182, 212, 0.7)'; // healthy cyan
        let glowColor = 'rgba(6, 182, 212, 0.2)';
        
        if (loadRatio > 0.85) {
          strokeColor = 'var(--status-critical)';
          glowColor = 'rgba(239, 68, 68, 0.4)';
        } else if (loadRatio > 0.6) {
          strokeColor = 'var(--status-warning)';
          glowColor = 'rgba(245, 158, 11, 0.3)';
        }

        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Draw diagonal truss bars inside the strut
        ctx.beginPath();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 1;
        const segmentCount = 10;
        const segmentW = (x2 - x1) / segmentCount;
        for (let i = 0; i < segmentCount; i++) {
          ctx.moveTo(x1 + i * segmentW, y - 6);
          ctx.lineTo(x1 + (i + 1) * segmentW, y + 6);
          ctx.moveTo(x1 + (i + 1) * segmentW, y - 6);
          ctx.lineTo(x1 + i * segmentW, y + 6);
        }
        ctx.stroke();

        // Draw PZT Sensor Patch in center of active strut
        const xCenter = (x1 + x2) / 2;
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;
        ctx.fillRect(xCenter - 15, y - 10, 30, 8);
        ctx.strokeRect(xCenter - 15, y - 10, 30, 8);
        
        // Sensor signal blinker
        ctx.fillStyle = loadRatio > 0.85 ? 'var(--status-critical)' : loadRatio > 0.6 ? 'var(--status-warning)' : 'var(--status-healthy)';
        ctx.beginPath();
        ctx.arc(xCenter, y - 6, 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = '8px JetBrains Mono';
        ctx.fillStyle = '#fff';
        ctx.fillText(`PZT-S${index+1}`, xCenter - 14, y - 13);
      } else {
        // Inactive strut drawn as dashed outline (design phase)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]); // reset
        
        ctx.font = '8px Outfit';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.fillText(`PROPOSED STRUT S${index+1}`, (x1+x2)/2 - 38, y + 3);
      }
    });

    // Draw Excavation Soil Level indicators (digger marker)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.beginPath();
    ctx.moveTo(xLeftWall, depthToY(stage));
    ctx.lineTo(xRightWall, depthToY(stage));
    ctx.stroke();

    ctx.font = '9px Outfit';
    ctx.fillStyle = 'var(--text-secondary)';
    ctx.fillText(`Excavation Subgrade Stage Level: -${stage.toFixed(1)}m`, xLeftWall + 15, depthToY(stage) - 6);
  }

  // Bind Geotech Controls
  function bindExcavationControls() {
    selectSoilProfile.addEventListener('change', updateExcavationSimulation);
    
    sliderSurcharge.addEventListener('input', () => {
      valSurcharge.textContent = `${sliderSurcharge.value} kPa`;
      updateExcavationSimulation();
    });

    excavationStageRadios.forEach(r => r.addEventListener('change', updateExcavationSimulation));
  }


  // 4. AI DIAGNOSTIC STUDIO (TAB 3)
  function initAILossChart() {
    const ctx = document.getElementById('ai-training-chart').getContext('2d');
    aiChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: Array.from({ length: 200 }, (_, i) => i + 1),
        datasets: [
          {
            label: 'MSE Loss',
            data: [],
            borderColor: 'rgba(168, 85, 247, 1)',
            yAxisID: 'y-loss',
            borderWidth: 2,
            pointRadius: 0,
            fill: false
          },
          {
            label: 'Accuracy (%)',
            data: [],
            borderColor: 'rgba(16, 185, 129, 1)',
            yAxisID: 'y-acc',
            borderWidth: 2,
            pointRadius: 0,
            fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: {
            title: { display: true, text: 'Training Epochs', color: '#94a3b8' },
            ticks: { color: '#64748b' },
            grid: { color: 'rgba(255, 255, 255, 0.05)' }
          },
          'y-loss': {
            type: 'linear',
            position: 'left',
            title: { display: true, text: 'Loss', color: 'rgba(168, 85, 247, 1)' },
            ticks: { color: '#64748b' },
            grid: { color: 'rgba(255, 255, 255, 0.05)' }
          },
          'y-acc': {
            type: 'linear',
            position: 'right',
            title: { display: true, text: 'Accuracy (%)', color: 'rgba(16, 185, 129, 1)' },
            ticks: { color: '#64748b' },
            grid: { drawOnChartArea: false } // hide grid overlapping
          }
        }
      }
    });
  }

  function updateAIDiagnosisReport(diagnosis) {
    const reportText = document.getElementById('ai-report-text');
    const headerAIStatus = document.getElementById('header-ai-status');

    headerAIStatus.textContent = 'ONLINE / CALIBRATED';
    headerAIStatus.style.color = 'var(--status-healthy)';

    // Compile message dynamically with scientific tags
    let content = `<b>CLASSIFIED STATUS:</b> <span class="telemetry-value-short ${diagnosis.status}">${diagnosis.label}</span><br>`;
    content += `<b>RMSD DISPLACEMENT INDEX:</b> <span style="font-family: var(--font-mono); color: var(--accent-cyan); font-weight:bold;">${state.emi.rmsd.toFixed(2)}%</span><br>`;
    if (state.excavation.data) {
      content += `<b>SAFETY FACTOR TELEMETRY:</b> <span style="font-family: var(--font-mono);">${state.excavation.data.structuralFS.toFixed(2)} FS</span><br>`;
    }
    content += `<b>DIAGNOSTIC CRITERIA:</b> Electromechanical Peak Splitting / Frequency Shift Model.<br><br>`;
    content += `<b>RECOMMENDED ACTION:</b> ${diagnosis.recommendation}`;

    reportText.innerHTML = content;
  }

  function bindAIControls() {
    btnTrainAI.addEventListener('click', () => {
      if (aiVisualizer.isTraining) return;

      btnTrainAI.disabled = true;
      btnTrainAI.classList.add('btn-secondary');
      document.querySelector('.scanning-block').classList.add('scanning');

      const valEpoch = document.getElementById('ai-telemetry-epoch');
      const valAccuracy = document.getElementById('ai-telemetry-accuracy');
      const badgeAITrained = document.getElementById('badge-ai-trained');

      // Reset charts
      aiChart.data.datasets[0].data = [];
      aiChart.data.datasets[1].data = [];
      aiChart.update();

      aiVisualizer.startTraining(
        // Callback each epoch
        (epoch, loss, accuracy) => {
          valEpoch.textContent = `${epoch} / 200`;
          valAccuracy.textContent = `${accuracy.toFixed(1)}%`;
          
          aiChart.data.datasets[0].data.push(loss);
          aiChart.data.datasets[1].data.push(accuracy);
          aiChart.update();
        },
        // Callback on complete
        () => {
          btnTrainAI.disabled = false;
          btnTrainAI.classList.remove('btn-secondary');
          document.querySelector('.scanning-block').classList.remove('scanning');
          
          badgeAITrained.textContent = 'ONLINE';
          badgeAITrained.className = 'badge-asia';
          badgeAITrained.style.borderColor = 'rgba(16, 185, 129, 0.3)';
          badgeAITrained.style.color = 'var(--status-healthy)';
          badgeAITrained.style.background = 'rgba(16, 185, 129, 0.08)';

          state.ai.trained = true;

          // Run first assessment prediction
          let highestRMSD = state.emi.rmsd;
          let fs = 3.0;
          if (state.excavation.data) {
            highestRMSD = Math.max(
              highestRMSD,
              state.excavation.data.sensorTelemetry.PZT_S1,
              state.excavation.data.sensorTelemetry.PZT_S2,
              state.excavation.data.sensorTelemetry.PZT_S3
            );
            fs = state.excavation.data.structuralFS;
          }
          
          const diagnosis = aiVisualizer.classify(highestRMSD, fs);
          updateAIDiagnosisReport(diagnosis);
        }
      );
    });
  }


  // 5. SENSOR NETWORK TOPOLOGY MAP (TAB 4)
  function initMapMiniChart() {
    const ctx = document.getElementById('map-mini-chart').getContext('2d');
    mapMiniChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: Array.from({ length: 50 }, (_, i) => i + 1),
        datasets: [{
          data: [],
          borderColor: 'rgba(6, 182, 212, 1)',
          borderWidth: 1.5,
          pointRadius: 0,
          fill: false
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { display: false },
          y: { display: false }
        }
      }
    });
  }

  function updateMapSelectedNodeUI(nodeId) {
    state.selectedMapNode = nodeId;
    
    // Highlight sensor pill list
    document.querySelectorAll('.sensor-pill').forEach(pill => {
      if (pill.getAttribute('data-node') === nodeId) {
        pill.classList.add('active');
      } else {
        pill.classList.remove('active');
      }
    });

    // Update Node details in card
    const nameEl = document.getElementById('map-selected-node');
    const locationEl = document.getElementById('map-node-location');
    const shiftEl = document.getElementById('map-node-shift');
    const rmsdEl = document.getElementById('map-node-rmsd');
    const diagEl = document.getElementById('map-node-diagnosis');

    nameEl.textContent = nodeId;

    let location = 'Diaphragm retaining wall - Level 1';
    let shift = '0.00 kHz';
    let rmsd = 0.2;
    let diagnosis = 'NOMINAL';
    let statusClass = 'healthy';
    
    // Extract real-time values from current simulator state
    if (nodeId.startsWith('PZT-S')) {
      const idx = parseInt(nodeId.charAt(5)) - 1;
      location = `axial support Strut Level ${idx + 1} (-${[2, 9, 16][idx]}.0m depth)`;
      
      if (state.excavation.data && state.excavation.data.activeStruts[idx]) {
        rmsd = state.excavation.data.sensorTelemetry[`PZT_S${idx+1}`];
        // Scale frequency shifts proportional to RMSD
        shift = `-${(rmsd * 0.12).toFixed(2)} kHz`;
        
        if (rmsd >= 15.0) {
          diagnosis = 'CRITICAL BUCKLE WARNING';
          statusClass = 'critical';
        } else if (rmsd >= 5.0) {
          diagnosis = 'STRESS ANOMALY / BENDING';
          statusClass = 'warning';
        }
      } else {
        rmsd = 0.0;
        shift = '0.00 kHz';
        diagnosis = state.excavation.data ? 'INACTIVE NODE (OFFLINE)' : 'ONLINE / STANDBY';
      }
    } else {
      // Wall nodes
      const idx = parseInt(nodeId.charAt(5)) - 1;
      location = `Diaphragm retaining wall boundary (-${[4, 14, 24][idx]}.0m depth)`;
      // Standard static/low variations for walls unless excavation is deep
      if (state.excavation.data) {
        const wallDef = state.excavation.data.maxDeflectionVal;
        rmsd = parseFloat(Math.min(18.0, 0.1 + wallDef * [0.05, 0.1, 0.12][idx]).toFixed(2));
        shift = `-${(rmsd * 0.08).toFixed(2)} kHz`;
        
        if (rmsd >= 12.0) {
          diagnosis = 'EXCESSIVE LATERAL WALL DRIFT';
          statusClass = 'warning';
        }
      } else {
        rmsd = 0.3;
        shift = '0.00 kHz';
        diagnosis = 'NOMINAL';
      }
    }

    shiftEl.textContent = shift;
    rmsdEl.textContent = `${rmsd.toFixed(2)}%`;
    diagEl.textContent = diagnosis;

    // Apply color class
    rmsdEl.className = `telemetry-value ${statusClass}`;
    diagEl.className = `telemetry-value ${statusClass}`;

    // Update map SVG highlights
    document.querySelectorAll('.sensor-node-dot circle').forEach(c => {
      c.setAttribute('fill', 'var(--status-healthy)');
    });
    
    const activeSvgNode = document.getElementById(`node-${nodeId}`);
    if (activeSvgNode) {
      const primaryCircle = activeSvgNode.querySelector('circle');
      if (statusClass === 'critical') {
        primaryCircle.setAttribute('fill', 'var(--status-critical)');
      } else if (statusClass === 'warning') {
        primaryCircle.setAttribute('fill', 'var(--status-warning)');
      } else {
        primaryCircle.setAttribute('fill', 'var(--accent-cyan)');
      }
    }

    // Load mini conductance waveform on select
    const baseVal = 1.0;
    const waveform = Array.from({ length: 50 }, (_, i) => {
      // Create a nice sinusoidal peak wave
      const ratio = i / 25;
      const peak = Math.exp(-Math.pow(ratio - 1, 2) / 0.1);
      // Shift peak slightly left based on RMSD
      const peakShifted = Math.exp(-Math.pow(ratio - (1 - rmsd/200), 2) / (0.1 + rmsd/150));
      return baseVal + peakShifted * 1.5 + Math.random() * 0.05;
    });

    mapMiniChart.data.datasets[0].data = waveform;
    mapMiniChart.data.datasets[0].borderColor = statusClass === 'critical' ? 'var(--status-critical)' : statusClass === 'warning' ? 'var(--status-warning)' : 'var(--accent-cyan)';
    mapMiniChart.update();
  }

  function bindMapControls() {
    // Clickable nodes in SVG
    document.querySelectorAll('.sensor-node-dot').forEach(node => {
      node.addEventListener('click', () => {
        const nodeId = node.id.replace('node-', '');
        updateMapSelectedNodeUI(nodeId);
      });
    });

    // Pill selections
    document.querySelectorAll('.sensor-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        const nodeId = pill.getAttribute('data-node');
        updateMapSelectedNodeUI(nodeId);
      });
    });
  }

  // 6. INITIALIZATION COORDINATION
  function init() {
    // 1. Setup Charts
    initEMIChart();
    initExcavationCharts();
    initAILossChart();
    initMapMiniChart();

    // 2. Setup AI visual canvas
    aiVisualizer.init();

    // 3. Bind Controller listeners
    bindEMIControls();
    bindExcavationControls();
    bindAIControls();
    bindMapControls();

    // 4. Run initial sweeps/simulations to display baseline state
    updateEMISweep();
    updateExcavationSimulation();
    updateMapSelectedNodeUI('PZT-S1');
  }

  // Execute initialization
  init();
});
