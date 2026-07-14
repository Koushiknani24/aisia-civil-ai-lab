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
      status: 'NOMINAL',
      pendingSweep: false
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
  const lblSweepWarning = document.getElementById('lbl-sweep-warning');

  // Form elements - Excavation
  const selectSoilProfile = document.getElementById('select-soil-profile');
  const sliderSurcharge = document.getElementById('slider-surcharge');
  const valSurcharge = document.getElementById('val-surcharge');
  const excavationStageRadios = document.querySelectorAll('input[name="excavation-stage"]');

  // Form elements - AI Studio
  const btnTrainAI = document.getElementById('btn-train-ai');
  const selectAISignalSource = document.getElementById('select-ai-signal-source');

  // Theme Toggle Elements
  const themeToggle = document.getElementById('theme-toggle-checkbox');

  // 1. THEME MANAGEMENT
  function getThemeColors() {
    const isDark = document.body.classList.contains('dark-theme');
    return {
      text: isDark ? '#94a3b8' : '#475569',
      textMuted: isDark ? '#64748b' : '#64748b',
      grid: isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(15, 23, 42, 0.06)',
      soilSoft: isDark ? '#1c1e28' : '#f1f5f9',
      soilStiff: isDark ? '#141720' : '#e2e8f0',
      voidBg: isDark ? '#0b0f19' : '#ffffff',
      border: isDark ? '#334155' : '#e2e8f0',
      primary: isDark ? '#3b82f6' : '#2563eb'
    };
  }

  function initTheme() {
    // Default theme is Light Mode
    const savedTheme = localStorage.getItem('theme') || 'light';
    if (savedTheme === 'dark') {
      document.body.classList.add('dark-theme');
      if (themeToggle) themeToggle.checked = true;
    } else {
      document.body.classList.remove('dark-theme');
      if (themeToggle) themeToggle.checked = false;
    }
    
    // Initial charts colors update
    setTimeout(() => {
      updateAllChartsTheme();
    }, 100);
  }

  function updateAllChartsTheme() {
    const colors = getThemeColors();
    const charts = [emiChart, wallChart, settlementChart, aiChart, mapMiniChart];

    charts.forEach(chart => {
      if (!chart) return;

      // Update axes scales
      if (chart.options.scales) {
        Object.keys(chart.options.scales).forEach(scaleKey => {
          const scale = chart.options.scales[scaleKey];
          if (scale.ticks) {
            scale.ticks.color = colors.text;
            scale.ticks.font = { family: 'Inter', size: 10 };
          }
          if (scale.title) {
            scale.title.color = colors.text;
            scale.title.font = { family: 'Inter', size: 11, weight: '500' };
          }
          if (scale.grid) {
            scale.grid.color = colors.grid;
          }
        });
      }

      // Update legends
      if (chart.options.plugins && chart.options.plugins.legend) {
        if (chart.options.plugins.legend.labels) {
          chart.options.plugins.legend.labels.color = colors.text;
          chart.options.plugins.legend.labels.font = { family: 'Inter', size: 11 };
        }
      }

      chart.update();
    });
  }

  if (themeToggle) {
    themeToggle.addEventListener('change', () => {
      if (themeToggle.checked) {
        document.body.classList.add('dark-theme');
        localStorage.setItem('theme', 'dark');
      } else {
        document.body.classList.remove('dark-theme');
        localStorage.setItem('theme', 'light');
      }

      updateAllChartsTheme();
      drawExcavationProfile();
      aiVisualizer.buildNetworkLayout();
      aiVisualizer.animate();
      updateMapSelectedNodeUI(state.selectedMapNode);
    });
  }

  // 2. ROUTING & TAB NAVIGATION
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
        runAIDiagnosis();
      }, 50);
    } else if (tabId === 'excavation-tab') {
      setTimeout(() => {
        drawExcavationProfile();
      }, 50);
    } else if (tabId === 'network-map') {
      updateMapSelectedNodeUI(state.selectedMapNode);
    }
  }

  // 3. EMI SPECTROSCOPY SIMULATOR (TAB 1)
  function initEMIChart() {
    const ctx = document.getElementById('emi-chart').getContext('2d');
    const colors = getThemeColors();
    
    emiChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: [],
        datasets: [
          {
            label: 'Baseline (Healthy)',
            data: [],
            borderColor: 'rgba(148, 163, 184, 0.4)',
            borderWidth: 2,
            borderDash: [4, 4],
            pointRadius: 0,
            fill: false
          },
          {
            label: 'Current Telemetry',
            data: [],
            borderColor: '#2563eb', // Corporate Blue
            borderWidth: 2.5,
            pointRadius: 0,
            fill: false
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            labels: { color: colors.text, font: { family: 'Inter' } }
          }
        },
        scales: {
          x: {
            title: { display: true, text: 'Frequency (kHz)', color: colors.text },
            ticks: { color: colors.text, maxTicksLimit: 12 },
            grid: { color: colors.grid }
          },
          y: {
            title: { display: true, text: 'Conductance G (mS)', color: colors.text },
            ticks: { color: colors.text },
            grid: { color: colors.grid }
          }
        }
      }
    });
  }

  function updateEMISweep() {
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
      badgeRMSD.style.borderColor = 'rgba(5, 150, 105, 0.3)';
      badgeRMSD.style.color = 'var(--status-healthy)';
      badgeRMSD.style.background = 'rgba(5, 150, 105, 0.08)';
    } else if (statusClass === 'warning') {
      badgeRMSD.style.borderColor = 'rgba(217, 119, 6, 0.3)';
      badgeRMSD.style.color = 'var(--status-warning)';
      badgeRMSD.style.background = 'rgba(217, 119, 6, 0.08)';
    } else {
      badgeRMSD.style.borderColor = 'rgba(220, 38, 38, 0.3)';
      badgeRMSD.style.color = 'var(--status-critical)';
      badgeRMSD.style.background = 'rgba(220, 38, 38, 0.08)';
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
      
      const offsetPercent = 50 + (damageDistance * 4.5); 
      visualCrack.style.left = `${offsetPercent}%`;
      
      stressGlow.style.opacity = (damageSeverity / 100) * 0.8;
      stressGlow.style.left = `${offsetPercent - 15}%`;
    } else {
      visualCrack.style.opacity = 0;
      stressGlow.style.opacity = 0;
    }

    // Reset warnings
    state.emi.pendingSweep = false;
    if (lblSweepWarning) lblSweepWarning.classList.remove('show');

    // Run AI diagnosis
    runAIDiagnosis();
  }

  // Trigger warning on slider changes without updating sweep instantly
  function triggerPendingSweep() {
    state.emi.pendingSweep = true;
    if (lblSweepWarning) lblSweepWarning.classList.add('show');
  }

  function bindEMIControls() {
    emiDmgSeveritySlider.addEventListener('input', () => {
      emiDmgSeverityVal.textContent = `${emiDmgSeveritySlider.value}%`;
      triggerPendingSweep();
    });

    emiSensorDistSlider.addEventListener('input', () => {
      emiSensorDistVal.textContent = `${emiSensorDistSlider.value}m`;
      triggerPendingSweep();
    });

    emiMaterialRadios.forEach(r => r.addEventListener('change', triggerPendingSweep));
    emiDmgTypeRadios.forEach(r => r.addEventListener('change', triggerPendingSweep));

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


  // 4. DEEP EXCAVATION SIMULATOR (TAB 2)
  function initExcavationCharts() {
    const colors = getThemeColors();

    // 1. Wall Deflection Chart
    const ctxWall = document.getElementById('wall-deflection-chart').getContext('2d');
    wallChart = new Chart(ctxWall, {
      type: 'line',
      data: {
        datasets: [{
          label: 'Deflection Profile',
          data: [],
          borderColor: '#2563eb',
          borderWidth: 2.5,
          pointRadius: 0,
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
            title: { display: true, text: 'Deflection (mm)', color: colors.text },
            ticks: { color: colors.text },
            grid: { color: colors.grid },
            suggestedMax: 150
          },
          y: {
            title: { display: true, text: 'Depth (m)', color: colors.text },
            ticks: { color: colors.text },
            grid: { color: colors.grid },
            reverse: true,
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
          borderColor: '#7c3aed',
          borderWidth: 2,
          pointRadius: 0,
          fill: true,
          backgroundColor: 'rgba(124, 58, 237, 0.05)'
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
            title: { display: true, text: 'Distance from Wall (m)', color: colors.text },
            ticks: { color: colors.text },
            grid: { color: colors.grid }
          },
          y: {
            title: { display: true, text: 'Settlement (mm)', color: colors.text },
            ticks: { color: colors.text },
            grid: { color: colors.grid },
            reverse: true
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

    // Update geotechnical telemetry
    const telemetryBasal = document.getElementById('telemetry-basal-fs');
    const telemetryMaxDeflect = document.getElementById('telemetry-max-deflect');
    const headerGeotechFS = document.getElementById('header-geotech-fs');

    telemetryBasal.textContent = result.basalHeaveFS.toFixed(2);
    telemetryMaxDeflect.textContent = `${result.maxDeflectionVal.toFixed(1)} mm`;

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

    // Update struts
    const struts = ['S1', 'S2', 'S3'];
    const capacities = [1500, 2000, 2500];
    struts.forEach((strut, index) => {
      const forceEl = document.getElementById(`telemetry-${strut.toLowerCase()}-force`);
      const badgeEl = document.getElementById(`badge-${strut.toLowerCase()}-rmsd`);
      const isActive = result.activeStruts[index];

      if (isActive) {
        const force = result.strutForces[index];
        const rmsd = result.sensorTelemetry[`PZT_${strut}`];
        
        forceEl.textContent = `${force.toFixed(0)} kN`;
        badgeEl.textContent = `RMSD: ${rmsd.toFixed(1)}%`;
        
        let statusClass = 'healthy';
        if (rmsd >= 15.0) {
          statusClass = 'critical';
          badgeEl.className = 'badge-asia critical';
        } else if (rmsd >= 5.0) {
          statusClass = 'warning';
          badgeEl.className = 'badge-asia warning';
        } else {
          badgeEl.className = 'badge-asia';
          badgeEl.style.borderColor = 'var(--card-border)';
          badgeEl.style.color = 'var(--accent-primary)';
          badgeEl.style.background = 'var(--input-bg)';
        }
        
        forceEl.className = `telemetry-value ${statusClass}`;
      } else {
        forceEl.textContent = 'INACTIVE';
        forceEl.className = 'telemetry-value';
        badgeEl.textContent = 'OFFLINE';
        badgeEl.className = 'badge-asia';
        badgeEl.style.borderColor = 'var(--card-border)';
        badgeEl.style.color = 'var(--text-muted)';
        badgeEl.style.background = 'var(--input-bg)';
      }
    });

    drawExcavationProfile();

    // Run AI diagnosis
    runAIDiagnosis();
  }

  function drawExcavationProfile() {
    const canvas = document.getElementById('excavation-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const colors = getThemeColors();
    
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height || 440;

    const w = canvas.width;
    const h = canvas.height;
    
    ctx.clearRect(0, 0, w, h);

    const stage = state.excavation.data ? state.excavation.data.excavationDepth : 5;
    const wallDeflect = state.excavation.data ? state.excavation.data.wallDeflectionProfile : [];
    const activeStruts = state.excavation.data ? state.excavation.data.activeStruts : [true, false, false];
    
    const depthToY = (d) => 40 + (d / 35.0) * (h - 80);
    const xLeftWall = w * 0.28;
    const xRightWall = w * 0.72;

    // Draw soil layers using dynamic theme colors
    ctx.fillStyle = colors.soilSoft;
    ctx.fillRect(0, depthToY(0), w, depthToY(18) - depthToY(0));
    
    ctx.fillStyle = colors.soilStiff;
    ctx.fillRect(0, depthToY(18), w, depthToY(35) - depthToY(18));

    // Excavation hole void
    ctx.fillStyle = colors.voidBg;
    ctx.fillRect(xLeftWall, depthToY(0), xRightWall - xLeftWall, depthToY(stage) - depthToY(0));

    // Layer divider line
    ctx.strokeStyle = colors.border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, depthToY(18));
    ctx.lineTo(w, depthToY(18));
    ctx.stroke();

    // Soil layer labels
    ctx.fillStyle = colors.textMuted;
    ctx.font = '10px Inter';
    ctx.fillText('Soft Marine Clay (-0.0m to -18.0m)', 14, depthToY(8));
    ctx.fillText('Stiff Old Alluvium (-18.0m to -35.0m)', 14, depthToY(26));

    // Draw Ground surface settlement visual lines behind walls
    if (state.excavation.data) {
      ctx.strokeStyle = '#7c3aed';
      ctx.lineWidth = 1.5;
      
      // Left side settlement profile
      ctx.beginPath();
      state.excavation.data.settlementProfile.forEach(p => {
        const x = xLeftWall - p.distance * 3;
        const y = depthToY(0) + p.settlement * 0.8;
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

    // Draw Diaphragm Walls (D-walls)
    const drawWallOutline = (xBase, sign) => {
      ctx.beginPath();
      ctx.moveTo(xBase, depthToY(0));
      
      if (wallDeflect.length > 0) {
        wallDeflect.forEach(p => {
          const y = depthToY(p.depth);
          const xOffset = p.deflection * 0.45 * sign; 
          ctx.lineTo(xBase + xOffset, y);
        });
      } else {
        ctx.lineTo(xBase, depthToY(35));
      }
      
      ctx.lineTo(xBase + (6 * sign), depthToY(35));
      ctx.lineTo(xBase + (6 * sign), depthToY(0));
      ctx.closePath();
      
      ctx.fillStyle = '#64748b';
      ctx.fill();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    };

    drawWallOutline(xLeftWall, -1);
    drawWallOutline(xRightWall, 1);

    // Draw Horizontal Struts
    const strutDepths = [2, 9, 16];
    strutDepths.forEach((sd, index) => {
      const isActive = activeStruts[index];
      const y = depthToY(sd);
      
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

      ctx.beginPath();
      ctx.moveTo(x1, y - 5);
      ctx.lineTo(x2, y - 5);
      ctx.lineTo(x2, y + 5);
      ctx.lineTo(x1, y + 5);
      ctx.closePath();

      if (isActive) {
        ctx.fillStyle = colors.soilStiff;
        ctx.fill();
        
        const force = state.excavation.data ? state.excavation.data.strutForces[index] : 0;
        const capacity = index === 0 ? 1500 : index === 1 ? 2000 : 2500;
        const loadRatio = force / capacity;
        
        let strokeColor = '#2563eb'; // Corporate blue
        if (loadRatio > 0.85) {
          strokeColor = 'var(--status-critical)';
        } else if (loadRatio > 0.6) {
          strokeColor = 'var(--status-warning)';
        }

        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Draw flat trusses
        ctx.beginPath();
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 0.8;
        const segmentCount = 12;
        const segmentW = (x2 - x1) / segmentCount;
        for (let i = 0; i < segmentCount; i++) {
          ctx.moveTo(x1 + i * segmentW, y - 5);
          ctx.lineTo(x1 + (i + 1) * segmentW, y + 5);
        }
        ctx.stroke();

        // Sensor patch in center
        const xCenter = (x1 + x2) / 2;
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;
        ctx.fillRect(xCenter - 12, y - 8, 24, 6);
        ctx.strokeRect(xCenter - 12, y - 8, 24, 6);
        
        ctx.fillStyle = loadRatio > 0.85 ? 'var(--status-critical)' : loadRatio > 0.6 ? 'var(--status-warning)' : 'var(--status-healthy)';
        ctx.beginPath();
        ctx.arc(xCenter, y - 5, 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = '8px JetBrains Mono';
        ctx.fillStyle = colors.text;
        ctx.fillText(`PZT-S${index+1}`, xCenter - 13, y - 11);
      } else {
        ctx.strokeStyle = colors.border;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    });

    // Excavation soil bottom line
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(xLeftWall, depthToY(stage));
    ctx.lineTo(xRightWall, depthToY(stage));
    ctx.stroke();

    ctx.font = '9px Inter';
    ctx.fillStyle = colors.textMuted;
    ctx.fillText(`Excavation Bed: -${stage.toFixed(1)}m`, xLeftWall + 12, depthToY(stage) - 6);
  }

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
    const colors = getThemeColors();

    aiChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels: Array.from({ length: 200 }, (_, i) => i + 1),
        datasets: [
          {
            label: 'MSE Loss',
            data: [],
            borderColor: '#7c3aed',
            yAxisID: 'y-loss',
            borderWidth: 2,
            pointRadius: 0,
            fill: false
          },
          {
            label: 'Accuracy (%)',
            data: [],
            borderColor: '#059669',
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
            title: { display: true, text: 'Training Epochs', color: colors.text },
            ticks: { color: colors.text },
            grid: { color: colors.grid }
          },
          'y-loss': {
            type: 'linear',
            position: 'left',
            title: { display: true, text: 'Loss', color: '#7c3aed' },
            ticks: { color: colors.text },
            grid: { color: colors.grid }
          },
          'y-acc': {
            type: 'linear',
            position: 'right',
            title: { display: true, text: 'Accuracy (%)', color: '#059669' },
            ticks: { color: colors.text },
            grid: { drawOnChartArea: false }
          }
        }
      }
    });
  }

  function runAIDiagnosis() {
    if (!aiVisualizer.trained) return;

    const source = selectAISignalSource.value;
    let rmsd = 0.0;
    let fs = 3.0;

    if (source === 'emi_active') {
      rmsd = state.emi.rmsd;
      fs = state.excavation.data ? state.excavation.data.structuralFS : 3.0;
    } else if (source === 'pzt_s1') {
      if (state.excavation.data && state.excavation.data.activeStruts[0]) {
        rmsd = state.excavation.data.sensorTelemetry.PZT_S1;
        fs = state.excavation.data.structuralFS;
      }
    } else if (source === 'pzt_s2') {
      if (state.excavation.data && state.excavation.data.activeStruts[1]) {
        rmsd = state.excavation.data.sensorTelemetry.PZT_S2;
        fs = state.excavation.data.structuralFS;
      }
    } else if (source === 'pzt_s3') {
      if (state.excavation.data && state.excavation.data.activeStruts[2]) {
        rmsd = state.excavation.data.sensorTelemetry.PZT_S3;
        fs = state.excavation.data.structuralFS;
      }
    }

    const diagnosis = aiVisualizer.classify(rmsd, fs);
    updateAIDiagnosisReport(diagnosis);
  }

  function updateAIDiagnosisReport(diagnosis) {
    const reportText = document.getElementById('ai-report-text');
    const headerAIStatus = document.getElementById('header-ai-status');

    headerAIStatus.textContent = 'ONLINE / CALIBRATED';
    headerAIStatus.style.color = 'var(--status-healthy)';

    let content = `<b>CLASSIFIED STATUS:</b> <span class="telemetry-value-short ${diagnosis.status}">${diagnosis.label}</span><br>`;
    content += `<b>RMSD DISPLACEMENT INDEX:</b> <span style="font-family: var(--font-mono); color: var(--accent-primary); font-weight:bold;">${state.emi.rmsd.toFixed(2)}%</span><br>`;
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

      aiChart.data.datasets[0].data = [];
      aiChart.data.datasets[1].data = [];
      aiChart.update();

      aiVisualizer.startTraining(
        (epoch, loss, accuracy) => {
          valEpoch.textContent = `${epoch} / 200`;
          valAccuracy.textContent = `${accuracy.toFixed(1)}%`;
          
          aiChart.data.datasets[0].data.push(loss);
          aiChart.data.datasets[1].data.push(accuracy);
          aiChart.update();
        },
        () => {
          btnTrainAI.disabled = false;
          btnTrainAI.classList.remove('btn-secondary');
          document.querySelector('.scanning-block').classList.remove('scanning');
          
          badgeAITrained.textContent = 'ONLINE';
          badgeAITrained.className = 'badge-asia';
          badgeAITrained.style.borderColor = 'var(--card-border)';
          badgeAITrained.style.color = 'var(--status-healthy)';
          badgeAITrained.style.background = 'var(--input-bg)';

          state.ai.trained = true;
          runAIDiagnosis();
        }
      );
    });

    if (selectAISignalSource) {
      selectAISignalSource.addEventListener('change', () => {
        runAIDiagnosis();
      });
    }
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
          borderColor: '#2563eb',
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
    const colors = getThemeColors();
    
    document.querySelectorAll('.sensor-pill').forEach(pill => {
      if (pill.getAttribute('data-node') === nodeId) {
        pill.classList.add('active');
      } else {
        pill.classList.remove('active');
      }
    });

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
    
    if (nodeId.startsWith('PZT-S')) {
      const idx = parseInt(nodeId.charAt(5)) - 1;
      location = `axial support Strut Level ${idx + 1} (-${[2, 9, 16][idx]}.0m depth)`;
      
      if (state.excavation.data && state.excavation.data.activeStruts[idx]) {
        rmsd = state.excavation.data.sensorTelemetry[`PZT_S${idx+1}`];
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
      const idx = parseInt(nodeId.charAt(5)) - 1;
      location = `Diaphragm retaining wall boundary (-${[4, 14, 24][idx]}.0m depth)`;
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

    rmsdEl.className = `telemetry-value ${statusClass}`;
    diagEl.className = `telemetry-value ${statusClass}`;

    // Update map SVG highlights
    document.querySelectorAll('.sensor-node-dot circle:first-child').forEach(c => {
      c.setAttribute('fill', 'var(--status-healthy)');
    });
    
    const activeSvgNode = document.getElementById(`node-${nodeId}`);
    if (activeSvgNode) {
      const primaryCircle = activeSvgNode.querySelector('circle:first-child');
      if (statusClass === 'critical') {
        primaryCircle.setAttribute('fill', 'var(--status-critical)');
      } else if (statusClass === 'warning') {
        primaryCircle.setAttribute('fill', 'var(--status-warning)');
      } else {
        primaryCircle.setAttribute('fill', 'var(--accent-primary)');
      }
    }

    const baseVal = 1.0;
    const waveform = Array.from({ length: 50 }, (_, i) => {
      const ratio = i / 25;
      const peakShifted = Math.exp(-Math.pow(ratio - (1 - rmsd/200), 2) / (0.1 + rmsd/150));
      return baseVal + peakShifted * 1.5 + Math.random() * 0.04;
    });

    mapMiniChart.data.datasets[0].data = waveform;
    mapMiniChart.data.datasets[0].borderColor = statusClass === 'critical' ? 'var(--status-critical)' : statusClass === 'warning' ? 'var(--status-warning)' : 'var(--accent-primary)';
    mapMiniChart.update();
  }

  function bindMapControls() {
    document.querySelectorAll('.sensor-node-dot').forEach(node => {
      node.addEventListener('click', () => {
        const nodeId = node.id.replace('node-', '');
        updateMapSelectedNodeUI(nodeId);
      });
    });

    document.querySelectorAll('.sensor-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        const nodeId = pill.getAttribute('data-node');
        updateMapSelectedNodeUI(nodeId);
      });
    });
  }

  // 6. INITIALIZATION
  function init() {
    initEMIChart();
    initExcavationCharts();
    initAILossChart();
    initMapMiniChart();

    aiVisualizer.init();

    bindEMIControls();
    bindExcavationControls();
    bindAIControls();
    bindMapControls();

    initTheme();

    updateEMISweep();
    updateExcavationSimulation();
    updateMapSelectedNodeUI('PZT-S1');
  }

  init();
});
