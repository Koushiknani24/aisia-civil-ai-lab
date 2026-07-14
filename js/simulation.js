/* AISIA-Lab: AI-Powered Civil Engineering Virtual Lab */
/* simulation.js: Physics/Analytical EMI Simulation Engine */

class EMISimulator {
  constructor() {
    // Standard baseline structural resonances (natural frequencies in kHz)
    this.baselines = {
      concrete: [
        { f: 22.5, A: 4.2, zeta: 0.02 },
        { f: 38.0, A: 6.5, zeta: 0.018 },
        { f: 55.2, A: 3.8, zeta: 0.025 },
        { f: 72.8, A: 8.2, zeta: 0.015 },
        { f: 88.5, A: 5.1, zeta: 0.022 }
      ],
      steel: [
        { f: 18.2, A: 8.5, zeta: 0.005 },
        { f: 34.5, A: 12.0, zeta: 0.004 },
        { f: 51.0, A: 7.2, zeta: 0.006 },
        { f: 68.8, A: 15.1, zeta: 0.003 },
        { f: 85.3, A: 9.8, zeta: 0.005 }
      ],
      rock: [
        { f: 28.1, A: 3.1, zeta: 0.04 },
        { f: 45.4, A: 4.8, zeta: 0.035 },
        { f: 62.0, A: 3.5, zeta: 0.045 },
        { f: 78.6, A: 5.9, zeta: 0.038 },
        { f: 94.1, A: 4.2, zeta: 0.042 }
      ]
    };
  }

  /**
   * Generates conductance curves (Real part of Electromechanical Admittance)
   * over a frequency range of 10 kHz to 100 kHz.
   */
  generateEMICurves(material, damageType, damageSeverity, damageDistance) {
    const freqStart = 10.0; // kHz
    const freqEnd = 100.0;   // kHz
    const steps = 450;
    const stepSize = (freqEnd - freqStart) / steps;
    
    const baselineModes = this.baselines[material] || this.baselines.concrete;
    
    // Calculate damage impact parameters
    // Severity ranges 0 to 100
    const severityFactor = damageSeverity / 100;
    // Distance ranges 0 to 10 meters (near is high impact, far is low impact)
    // Distance attenuation: exp(-distance / 3)
    const distAttenuation = Math.exp(-damageDistance / 3.0);
    const overallDamageImpact = severityFactor * distAttenuation;

    // Shift frequencies down (stiffness loss) and increase damping (energy dissipation)
    const currentModes = baselineModes.map(mode => {
      // Crack or voids reduce stiffness, causing frequency shift
      let freqShift = 0.0;
      let dampingIncrease = 1.0;
      let ampReduction = 1.0;

      if (damageType === 'crack') {
        freqShift = 0.06 * overallDamageImpact; // up to 6% frequency reduction
        dampingIncrease = 1.0 + 3.0 * overallDamageImpact; // damping increases up to 4x
        ampReduction = 1.0 - 0.25 * overallDamageImpact; // amplitude decreases slightly
      } else if (damageType === 'void') {
        freqShift = 0.09 * overallDamageImpact; // voids/cavities reduce global stiffness more
        dampingIncrease = 1.0 + 1.8 * overallDamageImpact;
        ampReduction = 1.0 - 0.15 * overallDamageImpact;
      } else if (damageType === 'corrosion') {
        freqShift = 0.04 * overallDamageImpact;
        dampingIncrease = 1.0 + 4.5 * overallDamageImpact; // joint friction/damping increases heavily
        ampReduction = 1.0 - 0.40 * overallDamageImpact; // peak drops heavily
      }

      return {
        f: mode.f * (1.0 - freqShift),
        A: mode.A * ampReduction,
        zeta: mode.zeta * dampingIncrease
      };
    });

    const frequencies = [];
    const baselineG = [];
    const currentG = [];

    // Base capacitance effect of the PZT sensor (linear slope with frequency)
    const baseSlope = material === 'steel' ? 0.015 : 0.010;
    const baseOffset = 0.5;

    for (let i = 0; i <= steps; i++) {
      const f = freqStart + i * stepSize;
      frequencies.push(f.toFixed(2));

      // Calculate baseline Admittance Real Part (Conductance G in milliSiemens mS)
      let G_base = baseOffset + baseSlope * (f / 10);
      baselineModes.forEach(mode => {
        G_base += this.modalConductanceContribution(f, mode.f, mode.A, mode.zeta);
      });
      baselineG.push(G_base);

      // Calculate current Admittance Real Part
      let G_curr = baseOffset + baseSlope * (f / 10);
      currentModes.forEach(mode => {
        G_curr += this.modalConductanceContribution(f, mode.f, mode.A, mode.zeta);
      });
      
      // Add very minor high-frequency measurement noise
      const noise = (Math.random() - 0.5) * 0.02;
      currentG.push(Math.max(0.1, G_curr + noise));
    }

    // Calculate RMSD damage index
    const rmsd = this.calculateRMSD(baselineG, currentG);

    return {
      frequencies,
      baselineG,
      currentG,
      rmsd
    };
  }

  /**
   * Resonant frequency contribution to conductance
   * Based on Lorentzian line shape / mechanical admittance curve
   */
  modalConductanceContribution(f, f_n, A, zeta) {
    const ratio = f / f_n;
    // Standard structural frequency response function (imaginary component of mechanical compliance,
    // which maps to the real part of electrical admittance through electromechanical coupling)
    const denominator = Math.pow(1 - ratio * ratio, 2) + Math.pow(2 * zeta * ratio, 2);
    return (A * 2 * zeta * ratio) / denominator;
  }

  /**
   * Computes the Root Mean Square Deviation (RMSD) damage index in percentage
   */
  calculateRMSD(baseline, current) {
    let sumDiffSq = 0;
    let sumBaseSq = 0;
    const N = baseline.length;

    for (let i = 0; i < N; i++) {
      const diff = current[i] - baseline[i];
      sumDiffSq += diff * diff;
      sumBaseSq += baseline[i] * baseline[i];
    }

    if (sumBaseSq === 0) return 0;
    const rmsd = Math.sqrt(sumDiffSq / sumBaseSq) * 100;
    return parseFloat(rmsd.toFixed(2));
  }
}

// Export singleton instance or register globally
window.emiSimulator = new EMISimulator();
