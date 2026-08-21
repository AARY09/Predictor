/**
 * Student Placement Predictor - Frontend JavaScript Controller
 */

document.addEventListener('DOMContentLoaded', () => {
    // Form Elements
    const predictionForm = document.getElementById('prediction-form');
    const submitBtn = document.getElementById('submit-btn');
    const resetBtn = document.getElementById('reset-btn');

    // Dual Input Pairs (Slider + Number)
    const inputs = {
        cgpa: {
            number: document.getElementById('cgpa-number'),
            slider: document.getElementById('cgpa-slider'),
            min: 0.0, max: 10.0
        },
        iq: {
            number: document.getElementById('iq-number'),
            slider: document.getElementById('iq-slider'),
            min: 50, max: 150
        },
        profile: {
            number: document.getElementById('profile-number'),
            slider: document.getElementById('profile-slider'),
            min: 0, max: 100
        }
    };

    // Result States Containers
    const resultIdle = document.getElementById('result-idle');
    const resultLoading = document.getElementById('result-loading');
    const resultDisplay = document.getElementById('result-display');

    // Result Elements
    const statusBanner = document.getElementById('status-banner');
    const statusIcon = document.getElementById('status-icon');
    const statusTitle = document.getElementById('status-title');
    const statusDescription = document.getElementById('status-description');
    
    const gaugeFill = document.getElementById('gauge-fill');
    const gaugeValueText = document.getElementById('gauge-value');
    const outcomeValueText = document.getElementById('outcome-value');
    const decisionScoreText = document.getElementById('decision-score-value');

    // Breakdown Elements
    const barCgpaVal = document.getElementById('bar-cgpa-val');
    const barCgpaFill = document.getElementById('bar-cgpa-fill');
    
    const barIqVal = document.getElementById('bar-iq-val');
    const barIqFill = document.getElementById('bar-iq-fill');
    
    const barProfileVal = document.getElementById('bar-profile-val');
    const barProfileFill = document.getElementById('bar-profile-fill');

    const insightsList = document.getElementById('insights-list');

    // Preset Buttons
    const presetButtons = document.querySelectorAll('.btn-preset');

    /* -------------------------------------------------------------------------- */
    /* 1. Synchronize Slider and Number Inputs                                    */
    /* -------------------------------------------------------------------------- */
    Object.keys(inputs).forEach(key => {
        const item = inputs[key];
        
        // When slider moves -> update number input
        item.slider.addEventListener('input', (e) => {
            item.number.value = parseFloat(e.target.value).toFixed(key === 'cgpa' ? 2 : 0);
        });

        // When number input changes -> update slider
        item.number.addEventListener('input', (e) => {
            let val = parseFloat(e.target.value);
            if (isNaN(val)) return;
            if (val < item.min) val = item.min;
            if (val > item.max) val = item.max;
            item.slider.value = val;
        });
    });

    /* -------------------------------------------------------------------------- */
    /* 2. Quick Presets Handler                                                   */
    /* -------------------------------------------------------------------------- */
    presetButtons.forEach(button => {
        button.addEventListener('click', () => {
            const cgpa = parseFloat(button.dataset.cgpa);
            const iq = parseInt(button.dataset.iq);
            const profile = parseInt(button.dataset.profile);

            // Update inputs and sliders
            inputs.cgpa.number.value = cgpa.toFixed(2);
            inputs.cgpa.slider.value = cgpa;

            inputs.iq.number.value = iq;
            inputs.iq.slider.value = iq;

            inputs.profile.number.value = profile;
            inputs.profile.slider.value = profile;

            // Trigger prediction automatically
            executePrediction();
        });
    });

    /* -------------------------------------------------------------------------- */
    /* 3. Form Reset Handler                                                      */
    /* -------------------------------------------------------------------------- */
    resetBtn.addEventListener('click', () => {
        // Reset defaults
        inputs.cgpa.number.value = "7.50";
        inputs.cgpa.slider.value = 7.50;

        inputs.iq.number.value = "98";
        inputs.iq.slider.value = 98;

        inputs.profile.number.value = "70";
        inputs.profile.slider.value = 70;

        // Reset state view
        switchState('idle');
    });

    /* -------------------------------------------------------------------------- */
    /* 4. Form Submission & API Request                                          */
    /* -------------------------------------------------------------------------- */
    predictionForm.addEventListener('submit', (e) => {
        e.preventDefault();
        executePrediction();
    });

    async function executePrediction() {
        const payload = {
            cgpa: parseFloat(inputs.cgpa.number.value),
            iq: parseInt(inputs.iq.number.value),
            profile_score: parseInt(inputs.profile.number.value)
        };

        // Switch to loading state
        switchState('loading');

        try {
            const response = await fetch('/api/predict', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.detail || 'Prediction failed');
            }

            const data = await response.json();
            
            // Artificial minimal delay for smooth UX loading transition
            setTimeout(() => {
                renderResults(data);
                switchState('display');
            }, 300);

        } catch (error) {
            console.error('Error executing prediction:', error);
            alert(`Error: ${error.message}`);
            switchState('idle');
        }
    }

    /* -------------------------------------------------------------------------- */
    /* 5. Render API Results in DOM                                              */
    /* -------------------------------------------------------------------------- */
    function renderResults(data) {
        const isPlaced = data.prediction === 1;

        // Update Status Banner
        statusBanner.className = `status-banner ${isPlaced ? 'placed' : 'unplaced'}`;
        statusIcon.textContent = isPlaced ? '🎉' : '⚠️';
        statusTitle.textContent = isPlaced ? 'High Placement Likelihood' : 'Unlikely to be Placed';
        statusDescription.textContent = isPlaced
            ? 'This student profile exhibits metrics strongly correlated with historical placement success.'
            : 'This profile falls below historical placement benchmarks. Recommendations are provided below to improve metrics.';

        // Update Decision & Outcome texts
        outcomeValueText.textContent = data.label || (isPlaced ? 'Placed' : 'Not Placed');
        outcomeValueText.style.color = isPlaced ? '#34d399' : '#fb7185';
        if (decisionScoreText) {
            decisionScoreText.textContent = data.decision_score !== undefined ? data.decision_score.toFixed(4) : (isPlaced ? 'Positive (+)' : 'Negative (-)');
        }

        // Animate Gauge Meter
        const confVal = data.confidence_percentage !== undefined ? data.confidence_percentage : (isPlaced ? 90.0 : 20.0);
        animateGauge(confVal, isPlaced);

        // Update Breakdown Progress Bars
        // CGPA progress (0 - 10 mapped to 0% - 100%)
        const cgpaVal = data.inputs.cgpa;
        barCgpaVal.textContent = `${cgpaVal.toFixed(2)} / 10`;
        barCgpaFill.style.width = `${(cgpaVal / 10.0) * 100}%`;

        // IQ progress (min: 50, max: 150)
        const iqVal = data.inputs.iq;
        barIqVal.textContent = `${iqVal} PTS`;
        const iqPercent = Math.min(Math.max(((iqVal - 50) / (150 - 50)) * 100, 0), 100);
        barIqFill.style.width = `${iqPercent}%`;

        // Profile Score progress (0 - 100)
        const profileVal = data.inputs.profile_score;
        barProfileVal.textContent = `${profileVal}%`;
        barProfileFill.style.width = `${profileVal}%`;

        // Update Insights List
        insightsList.innerHTML = '';
        if (data.insights && data.insights.length > 0) {
            data.insights.forEach(insight => {
                const li = document.createElement('li');
                li.textContent = insight;
                insightsList.appendChild(li);
            });
        }

        // Add overall recommendation insight based on prediction
        const summaryLi = document.createElement('li');
        if (isPlaced) {
            summaryLi.textContent = '🌟 Strong overall candidate. Focus on interview prep and domain projects to maximize placement package.';
        } else {
            summaryLi.textContent = '💡 Target CGPA ≥ 7.50 or enhance technical projects / internship profile to boost SVM placement confidence score.';
        }
        insightsList.appendChild(summaryLi);
    }

    /* -------------------------------------------------------------------------- */
    /* 6. Radial Gauge Animation Helper                                          */
    /* -------------------------------------------------------------------------- */
    function animateGauge(targetPercentage, isPlaced) {
        const circumference = 264; // 2 * PI * r = 2 * 3.14159 * 42
        const strokeDashoffset = circumference - (targetPercentage / 100) * circumference;

        gaugeFill.style.stroke = isPlaced ? '#10b981' : '#f43f5e';
        gaugeFill.style.strokeDashoffset = strokeDashoffset;

        // Counter animation
        let currentVal = 0;
        const duration = 800; // ms
        const steps = 30;
        const increment = targetPercentage / steps;
        const stepTime = duration / steps;

        const counterInterval = setInterval(() => {
            currentVal += increment;
            if (currentVal >= targetPercentage) {
                currentVal = targetPercentage;
                clearInterval(counterInterval);
            }
            gaugeValueText.textContent = `${currentVal.toFixed(1)}%`;
        }, stepTime);
    }

    /* -------------------------------------------------------------------------- */
    /* 7. Switch Result States Helper                                            */
    /* -------------------------------------------------------------------------- */
    function switchState(state) {
        resultIdle.classList.add('hidden');
        resultLoading.classList.add('hidden');
        resultDisplay.classList.add('hidden');

        resultIdle.classList.remove('active');
        resultLoading.classList.remove('active');
        resultDisplay.classList.remove('active');

        if (state === 'idle') {
            resultIdle.classList.remove('hidden');
            resultIdle.classList.add('active');
        } else if (state === 'loading') {
            resultLoading.classList.remove('hidden');
            resultLoading.classList.add('active');
        } else if (state === 'display') {
            resultDisplay.classList.remove('hidden');
            resultDisplay.classList.add('active');
        }
    }
});
