/**
 * Quantum Calc - Modern Advanced Calculator Application
 * Features: Shunting-Yard Math Parser, Web Audio Click Synth, Theme Manager,
 *           Local Storage History, Copy/Paste Clipboard Hooks, Keyboard Event Binding.
 */

document.addEventListener('DOMContentLoaded', () => {
    // DOM Cache
    const mainDisplay = document.getElementById('main-display');
    const subDisplay = document.getElementById('sub-display');
    const previewDisplay = document.getElementById('preview-display');
    const calculatorCard = document.getElementById('calculator');
    const keys = document.querySelectorAll('.key');
    const kbTip = document.getElementById('kb-tip');

    // Controls
    const themeBtn = document.getElementById('theme-btn');
    const themeMenu = document.getElementById('theme-menu');
    const toggleSoundBtn = document.getElementById('toggle-sound');
    const toggleHistoryBtn = document.getElementById('toggle-history');
    const copyBtn = document.getElementById('copy-btn');
    const pasteBtn = document.getElementById('paste-btn');
    const copyToast = document.getElementById('copy-toast');

    // History Panel
    const historyDrawer = document.getElementById('history-drawer');
    const closeHistoryBtn = document.getElementById('close-history');
    const historyList = document.getElementById('history-list');
    const clearAllHistoryBtn = document.getElementById('clear-all-history');

    // State Variables
    let expression = '0';
    let lastResult = '';
    let isEvaluated = false;
    let soundEnabled = localStorage.getItem('calc-sound') !== 'false'; // Default: true
    let activeTheme = localStorage.getItem('calc-theme') || 'dark';
    let history = JSON.parse(localStorage.getItem('calc-history')) || [];

    // ==========================================================================
    // 1. THEME MANAGER
    // ==========================================================================
    const applyTheme = (themeName) => {
        document.body.className = `theme-${themeName}`;
        localStorage.setItem('calc-theme', themeName);
        
        // Update active class in menu
        document.querySelectorAll('.theme-opt').forEach(opt => {
            if (opt.getAttribute('data-theme') === themeName) {
                opt.classList.add('active');
            } else {
                opt.classList.remove('active');
            }
        });
    };

    applyTheme(activeTheme);

    themeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        themeMenu.classList.toggle('show');
    });

    document.querySelectorAll('.theme-opt').forEach(opt => {
        opt.addEventListener('click', (e) => {
            const theme = e.target.getAttribute('data-theme');
            applyTheme(theme);
            themeMenu.classList.remove('show');
        });
    });

    // Close theme menu on outside click
    document.addEventListener('click', () => {
        themeMenu.classList.remove('show');
    });

    // ==========================================================================
    // 2. AUDIO FEEDBACK (WEB AUDIO API SYNTHESIZER)
    // ==========================================================================
    const updateSoundIcon = () => {
        const soundOnIcon = toggleSoundBtn.querySelector('.icon-sound-on');
        const soundOffIcon = toggleSoundBtn.querySelector('.icon-sound-off');
        if (soundEnabled) {
            soundOnIcon.classList.remove('hidden');
            soundOffIcon.classList.add('hidden');
        } else {
            soundOnIcon.classList.add('hidden');
            soundOffIcon.classList.remove('hidden');
        }
    };

    updateSoundIcon();

    const playClickSynth = () => {
        if (!soundEnabled) return;
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            
            // Clean metallic-plastic tap sound sweep
            osc.type = 'sine';
            osc.frequency.setValueAtTime(650, ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + 0.04);
            
            gain.gain.setValueAtTime(0.06, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.04);
            
            osc.connect(gain);
            gain.connect(ctx.destination);
            
            osc.start();
            osc.stop(ctx.currentTime + 0.045);
        } catch (e) {
            console.warn("Web Audio API not fully initialized or blocked by browser policy.", e);
        }
    };

    toggleSoundBtn.addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        localStorage.setItem('calc-sound', soundEnabled);
        updateSoundIcon();
    });

    // ==========================================================================
    // 3. SHUNTING-YARD PARSER ENGINE (SAFE COMPUTATION)
    // ==========================================================================
    
    // Operator metadata
    const OPERATORS = {
        '+': { precedence: 1, associativity: 'L' },
        '-': { precedence: 1, associativity: 'L' },
        '*': { precedence: 2, associativity: 'L' },
        '/': { precedence: 2, associativity: 'L' },
        'mod': { precedence: 2, associativity: 'L' },
        '^': { precedence: 3, associativity: 'R' },
        'u-': { precedence: 4, associativity: 'R' }, // Unary Minus
        'u+': { precedence: 4, associativity: 'R' }, // Unary Plus
        '%': { precedence: 5, associativity: 'L', postfix: true } // Postfix Percentage
    };

    // Helper: is a character a digit or decimal point
    const isDigit = (c) => /[\d\.]/.test(c);

    // Tokenizer
    const tokenize = (str) => {
        const tokens = [];
        let i = 0;
        
        // Remove spaces
        str = str.replace(/\s+/g, '');

        while (i < str.length) {
            const char = str[i];

            // 1. Check for Numbers (including scientific notation e.g. 1e+5)
            if (isDigit(char)) {
                let numStr = '';
                while (i < str.length && (isDigit(str[i]) || (str[i] === 'e' && /[\+\-0-9]/.test(str[i+1])))) {
                    numStr += str[i];
                    // If it was scientific 'e', grab the sign and the exponent
                    if (str[i] === 'e') {
                        i++;
                        if (str[i] === '+' || str[i] === '-') {
                            numStr += str[i];
                            i++;
                        }
                        while (i < str.length && /\d/.test(str[i])) {
                            numStr += str[i];
                            i++;
                        }
                        continue;
                    }
                    i++;
                }
                tokens.push({ type: 'NUMBER', value: parseFloat(numStr) });
                continue;
            }

            // 2. Constants / Math Constants
            if (char === 'π') {
                tokens.push({ type: 'NUMBER', value: Math.PI });
                i++;
                continue;
            }
            if (char === 'e' && (i === str.length - 1 || !/[a-z]/i.test(str[i+1]))) {
                tokens.push({ type: 'NUMBER', value: Math.E });
                i++;
                continue;
            }

            // 3. Multi-character words (functions/mod)
            if (/[a-z]/i.test(char)) {
                let word = '';
                while (i < str.length && /[a-z]/i.test(str[i])) {
                    word += str[i];
                    i++;
                }
                if (word === 'mod') {
                    tokens.push({ type: 'OPERATOR', value: 'mod' });
                } else if (word === 'sqrt') {
                    tokens.push({ type: 'FUNCTION', value: 'sqrt' });
                } else {
                    throw new Error(`Unknown identifier: ${word}`);
                }
                continue;
            }

            // 4. Single-character Operators & Parens
            if (char in OPERATORS || char === '(' || char === ')') {
                if (char === '(') {
                    tokens.push({ type: 'LPAREN', value: '(' });
                } else if (char === ')') {
                    tokens.push({ type: 'RPAREN', value: ')' });
                } else {
                    tokens.push({ type: 'OPERATOR', value: char });
                }
                i++;
                continue;
            }

            throw new Error(`Unexpected character: ${char}`);
        }

        // Insert Implicit Multiplications:
        // Pattern: (NUMBER, RPAREN, %) followed immediately by (NUMBER, LPAREN, FUNCTION)
        const parsedTokens = [];
        for (let t = 0; t < tokens.length; t++) {
            const current = tokens[t];
            parsedTokens.push(current);
            if (t < tokens.length - 1) {
                const next = tokens[t + 1];
                const isCurrentLeft = (current.type === 'NUMBER' || current.type === 'RPAREN' || (current.type === 'OPERATOR' && current.value === '%'));
                const isNextRight = (next.type === 'NUMBER' || next.type === 'LPAREN' || next.type === 'FUNCTION');
                if (isCurrentLeft && isNextRight) {
                    parsedTokens.push({ type: 'OPERATOR', value: '*' });
                }
            }
        }

        // Identify Unary operators (+/-)
        const finalTokens = [];
        for (let t = 0; t < parsedTokens.length; t++) {
            const token = parsedTokens[t];
            if (token.type === 'OPERATOR' && (token.value === '+' || token.value === '-')) {
                const prev = t > 0 ? parsedTokens[t - 1] : null;
                const isUnary = !prev || prev.type === 'OPERATOR' || prev.type === 'LPAREN';
                if (isUnary) {
                    finalTokens.push({
                        type: 'OPERATOR',
                        value: token.value === '-' ? 'u-' : 'u+'
                    });
                    continue;
                }
            }
            finalTokens.push(token);
        }

        return finalTokens;
    };

    // Shunting-Yard Algorithm to convert Infix to RPN
    const shuntingYard = (tokens) => {
        const outputQueue = [];
        const operatorStack = [];

        for (const token of tokens) {
            if (token.type === 'NUMBER') {
                outputQueue.push(token);
            } else if (token.type === 'FUNCTION') {
                operatorStack.push(token);
            } else if (token.type === 'OPERATOR') {
                const op1 = token.value;
                
                // If it's a postfix operator (like %), push it to stack or handle immediately
                if (OPERATORS[op1].postfix) {
                    outputQueue.push(token);
                    continue;
                }

                while (operatorStack.length > 0) {
                    const top = operatorStack[operatorStack.length - 1];
                    if (top.type !== 'OPERATOR') break;
                    
                    const op2 = top.value;
                    const p1 = OPERATORS[op1].precedence;
                    const p2 = OPERATORS[op2].precedence;
                    const assoc1 = OPERATORS[op1].associativity;

                    if ((assoc1 === 'L' && p1 <= p2) || (assoc1 === 'R' && p1 < p2)) {
                        outputQueue.push(operatorStack.pop());
                    } else {
                        break;
                    }
                }
                operatorStack.push(token);
            } else if (token.type === 'LPAREN') {
                operatorStack.push(token);
            } else if (token.type === 'RPAREN') {
                let foundLparen = false;
                while (operatorStack.length > 0) {
                    const top = operatorStack[operatorStack.length - 1];
                    if (top.type === 'LPAREN') {
                        foundLparen = true;
                        operatorStack.pop();
                        break;
                    } else {
                        outputQueue.push(operatorStack.pop());
                    }
                }
                if (!foundLparen) {
                    throw new Error("Mismatched parentheses");
                }
                // If top of stack is function, pop it to output queue
                if (operatorStack.length > 0 && operatorStack[operatorStack.length - 1].type === 'FUNCTION') {
                    outputQueue.push(operatorStack.pop());
                }
            }
        }

        while (operatorStack.length > 0) {
            const top = operatorStack[operatorStack.length - 1];
            if (top.type === 'LPAREN' || top.type === 'RPAREN') {
                throw new Error("Mismatched parentheses");
            }
            outputQueue.push(operatorStack.pop());
        }

        return outputQueue;
    };

    // Evaluate RPN expression
    const evaluateRPN = (rpn) => {
        const stack = [];

        for (const token of rpn) {
            if (token.type === 'NUMBER') {
                stack.push(token.value);
            } else if (token.type === 'OPERATOR') {
                const op = token.value;
                if (op === '%') {
                    const a = stack.pop();
                    if (a === undefined) throw new Error("Invalid expression");
                    stack.push(a / 100);
                } else if (op === 'u-') {
                    const a = stack.pop();
                    if (a === undefined) throw new Error("Invalid expression");
                    stack.push(-a);
                } else if (op === 'u+') {
                    const a = stack.pop();
                    if (a === undefined) throw new Error("Invalid expression");
                    stack.push(a);
                } else {
                    // Binary operators
                    const b = stack.pop();
                    const a = stack.pop();
                    if (a === undefined || b === undefined) throw new Error("Invalid expression");

                    switch (op) {
                        case '+': stack.push(a + b); break;
                        case '-': stack.push(a - b); break;
                        case '*': stack.push(a * b); break;
                        case '/': 
                            if (b === 0) throw new Error("Cannot divide by zero");
                            stack.push(a / b); 
                            break;
                        case 'mod':
                            if (b === 0) throw new Error("Modulo by zero error");
                            stack.push(a % b);
                            break;
                        case '^': stack.push(Math.pow(a, b)); break;
                        default: throw new Error(`Unknown operator: ${op}`);
                    }
                }
            } else if (token.type === 'FUNCTION') {
                const func = token.value;
                const a = stack.pop();
                if (a === undefined) throw new Error("Invalid expression");

                if (func === 'sqrt') {
                    if (a < 0) throw new Error("Negative square root error");
                    stack.push(Math.sqrt(a));
                } else {
                    throw new Error(`Unknown function: ${func}`);
                }
            }
        }

        if (stack.length !== 1) {
            throw new Error("Evaluation anomaly");
        }

        return stack[0];
    };

    // Main compute runner
    const compute = (exprString) => {
        // Pre-sanitize double operators or dangling values
        let sanitized = exprString
            .replace(/×/g, '*')
            .replace(/÷/g, '/');

        // Close dangling open parentheses automatically to be helpful
        let openParens = (sanitized.match(/\(/g) || []).length;
        let closeParens = (sanitized.match(/\)/g) || []).length;
        while (openParens > closeParens) {
            sanitized += ')';
            closeParens++;
        }

        const tokens = tokenize(sanitized);
        const rpn = shuntingYard(tokens);
        const result = evaluateRPN(rpn);

        if (isNaN(result) || !isFinite(result)) {
            throw new Error("Calculation Error");
        }

        return result;
    };

    // ==========================================================================
    // 4. DISPLAY RENDERERS & FORMATTERS
    // ==========================================================================
    
    // Format individual numbers inside an expression to include commas
    const formatExpression = (exp) => {
        if (exp === '0' || exp === '') return '0';
        
        let formatted = exp
            .replace(/\*/g, ' × ')
            .replace(/\//g, ' ÷ ')
            .replace(/\+/g, ' + ')
            // Avoid spaces on unary minus or exponential e-
            .replace(/(\b|[0-9\)πe])\-/g, '$1 - ')
            .replace(/\^/g, ' ^ ')
            .replace(/mod/g, ' mod ')
            .replace(/sqrt/g, '√');

        // Regex matches standard decimals and integers, but ignores scientific format digits
        formatted = formatted.replace(/\b\d+(\.\d+)?\b/g, (match) => {
            // Do not comma format if it's right after 'e' or 'e+' or 'e-' as a scientific exponent
            const idx = formatted.indexOf(match);
            if (idx > 0 && formatted[idx - 1] === 'e') return match;
            if (idx > 1 && formatted[idx - 2] === 'e' && (formatted[idx - 1] === '+' || formatted[idx - 1] === '-')) return match;

            const parts = match.split('.');
            parts[0] = parseInt(parts[0], 10).toLocaleString('en-US');
            return parts.join('.');
        });

        return formatted;
    };

    // Format computed results nicely (with scientific notation fallback)
    const formatResult = (val) => {
        if (typeof val !== 'number') return val;
        
        // Handle floating point precision errors (e.g. 0.1 + 0.2)
        const fixedPrecision = parseFloat(val.toFixed(12));
        
        // If number is extremely large or extremely small, return scientific notation
        const absVal = Math.abs(fixedPrecision);
        if (absVal >= 1e15 || (absVal < 1e-6 && absVal > 0)) {
            return fixedPrecision.toExponential(7);
        }

        // Format regular numbers
        return fixedPrecision.toLocaleString('en-US', {
            maximumFractionDigits: 10
        });
    };

    const updateDisplay = () => {
        // Render expression
        mainDisplay.textContent = formatExpression(expression);

        // Responsive font scaling for long inputs
        const charCount = mainDisplay.textContent.length;
        if (charCount > 18) {
            mainDisplay.style.fontSize = '1.45rem';
        } else if (charCount > 12) {
            mainDisplay.style.fontSize = '1.8rem';
        } else {
            mainDisplay.style.fontSize = '2.2rem';
        }

        // Render preview calculation
        if (expression === '0' || expression === '') {
            previewDisplay.textContent = '';
            return;
        }

        try {
            // Attempt to compute live result preview
            // Avoid evaluation warnings or error text in preview
            const previewVal = compute(expression);
            previewDisplay.textContent = '= ' + formatResult(previewVal);
        } catch (e) {
            previewDisplay.textContent = '';
        }
    };

    // Trigger visual shake when errors occur
    const triggerErrorFeedback = (msg = "Error") => {
        mainDisplay.textContent = msg;
        previewDisplay.textContent = '';
        calculatorCard.classList.add('shake');
        playClickSynth(); // double sound on error
        setTimeout(() => {
            calculatorCard.classList.remove('shake');
        }, 400);
    };

    // ==========================================================================
    // 5. INPUT MUTATION HANDLERS
    // ==========================================================================
    const handleInput = (keyVal) => {
        playClickSynth();

        if (isEvaluated) {
            // If previous state was finished, reset expression except if joining operator
            if (['+', '-', '*', '/', '^', 'mod', '%'].includes(keyVal)) {
                expression = lastResult;
            } else {
                expression = '0';
            }
            isEvaluated = false;
        }

        if (expression === '0' && !['.', '+', '-', '*', '/', '^', 'mod', '%', ')'].includes(keyVal)) {
            expression = '';
        }

        // Core Operators validation to prevent consecutive invalid states
        const lastChar = expression[expression.length - 1];
        const operators = ['+', '-', '*', '/', '^', 'mod', '%'];

        if (operators.includes(keyVal)) {
            // Prevent consecutive operators
            if (operators.includes(lastChar) || (expression.endsWith('mod') && operators.includes(keyVal))) {
                // Replace the last operator with the new one
                if (expression.endsWith('mod')) {
                    expression = expression.slice(0, -3) + keyVal;
                } else {
                    expression = expression.slice(0, -1) + keyVal;
                }
                updateDisplay();
                return;
            }
        }

        // Prevent multiple decimals inside a single number
        if (keyVal === '.') {
            const tokens = expression.split(/[\+\-\*\/\(\)\^]|mod/);
            const currentToken = tokens[tokens.length - 1];
            if (currentToken.includes('.')) {
                triggerErrorFeedback("Multiple Decimals");
                setTimeout(updateDisplay, 1000);
                return;
            }
        }

        // Special keys handling
        switch (keyVal) {
            case 'clear':
                expression = '0';
                subDisplay.textContent = '';
                previewDisplay.textContent = '';
                break;
            case 'backspace':
                if (expression.endsWith('sqrt(')) {
                    expression = expression.slice(0, -5);
                } else if (expression.endsWith('mod')) {
                    expression = expression.slice(0, -3);
                } else {
                    expression = expression.slice(0, -1);
                }
                if (expression === '') expression = '0';
                break;
            case 'sqrt':
                expression += 'sqrt(';
                break;
            case 'sqr':
                expression += '^2';
                break;
            case 'rand':
                expression += Math.random().toFixed(4);
                break;
            case '+/-':
                toggleSign();
                break;
            case '=':
                triggerEvaluate();
                return;
            default:
                expression += keyVal;
        }

        updateDisplay();
    };

    const toggleSign = () => {
        // Negates the last active digit/constant
        const numRegex = /(\d+(?:\.\d+)?|π|e)$/;
        const match = expression.match(numRegex);
        if (match) {
            const lastNum = match[1];
            const beforeLast = expression.slice(0, -lastNum.length);
            
            // Check if there's already a unary minus before it
            if (beforeLast.endsWith('-') && (beforeLast.length === 1 || /[\+\-\*\/\(\^\s]/.test(beforeLast[beforeLast.length - 2]))) {
                expression = beforeLast.slice(0, -1) + lastNum;
            } else {
                expression = beforeLast + '-' + lastNum;
            }
        } else {
            // Default append minus
            if (expression === '0') expression = '-';
            else expression += '-';
        }
    };

    const triggerEvaluate = () => {
        if (expression === '' || expression === '0') return;

        try {
            const resultVal = compute(expression);
            const formattedRes = formatResult(resultVal);

            // Set displays
            subDisplay.textContent = formatExpression(expression) + ' =';
            mainDisplay.textContent = formattedRes;
            previewDisplay.textContent = '';
            
            // Add entry to history
            saveHistoryItem(expression, formattedRes);

            lastResult = resultVal.toString();
            expression = formattedRes.replace(/,/g, ''); // sync state without formatting strings
            isEvaluated = true;

            // Success pulse animation
            mainDisplay.classList.add('pulse');
            setTimeout(() => mainDisplay.classList.remove('pulse'), 400);

        } catch (error) {
            triggerErrorFeedback(error.message);
        }
    };

    // ==========================================================================
    // 6. KEYBOARD EVENT BINDINGS & HIGHLIGHTS
    // ==========================================================================
    const keyboardMap = {
        '0': '0', '1': '1', '2': '2', '3': '3', '4': '4',
        '5': '5', '6': '6', '7': '7', '8': '8', '9': '9',
        '.': '.', '+': '+', '-': '-', '*': '*', '/': '/',
        '%': '%', '^': '^', '(': '(', ')': ')',
        'Enter': '=', '=': '=',
        'Backspace': 'backspace',
        'Escape': 'clear', 'c': 'clear', 'C': 'clear'
    };

    document.addEventListener('keydown', (e) => {
        if (keyboardMap[e.key] !== undefined) {
            e.preventDefault();
            const targetVal = keyboardMap[e.key];
            
            // Highlight visual key
            const btn = document.querySelector(`.key[data-key="${targetVal}"]`);
            if (btn) {
                btn.classList.add('active-press');
                // Trigger button click simulation
                handleInput(targetVal);
                
                setTimeout(() => {
                    btn.classList.remove('active-press');
                }, 150);
            }

            // Quick display of keyboard active indicator
            kbTip.classList.add('active');
            clearTimeout(window.kbTipTimeout);
            window.kbTipTimeout = setTimeout(() => {
                kbTip.classList.remove('active');
            }, 1500);
        }
    });

    // Button click listeners
    keys.forEach(key => {
        key.addEventListener('click', (e) => {
            const keyVal = key.getAttribute('data-key');
            handleInput(keyVal);

            // Create standard ripple effect
            const ripple = document.createElement('span');
            ripple.classList.add('ripple');
            key.appendChild(ripple);
            
            const rect = key.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            
            ripple.style.left = `${x}px`;
            ripple.style.top = `${y}px`;

            setTimeout(() => {
                ripple.remove();
            }, 400);
        });
    });

    // ==========================================================================
    // 7. COPY & PASTE MANAGEMENT
    // ==========================================================================
    copyBtn.addEventListener('click', async () => {
        playClickSynth();
        const textToCopy = mainDisplay.textContent;
        try {
            await navigator.clipboard.writeText(textToCopy);
            copyToast.classList.add('show');
            setTimeout(() => copyToast.classList.remove('show'), 2000);
        } catch (err) {
            console.error("Clipboard copy failure", err);
        }
    });

    pasteBtn.addEventListener('click', async () => {
        playClickSynth();
        try {
            const text = await navigator.clipboard.readText();
            // Sanitize input: allow only digits, mathematical operators, spaces, decimals, and keywords
            const sanitized = text.replace(/[^0-9\+\-\*\/\(\)\.\^%eπ\s]|mod|sqrt/g, '');
            if (sanitized.trim() !== '') {
                if (expression === '0') {
                    expression = sanitized;
                } else {
                    expression += sanitized;
                }
                updateDisplay();
            } else {
                triggerErrorFeedback("Invalid Clipboard Content");
                setTimeout(updateDisplay, 1200);
            }
        } catch (err) {
            console.error("Clipboard paste failure", err);
        }
    });

    // ==========================================================================
    // 8. HISTORY CONTROL & PERSISTENCE
    // ==========================================================================
    const renderHistory = () => {
        historyList.innerHTML = '';
        if (history.length === 0) {
            historyList.innerHTML = '<li class="history-empty">No calculations yet</li>';
            return;
        }

        history.forEach((item, index) => {
            const li = document.createElement('li');
            li.className = 'history-item';
            li.setAttribute('data-index', index);
            
            // Allow reusing historical expression on container click
            li.innerHTML = `
                <div class="history-item-exp">${formatExpression(item.expr)}</div>
                <div class="history-item-res">${item.res}</div>
                <button class="history-delete-btn" aria-label="Delete history item" title="Delete Entry" data-index="${index}">
                    <svg viewBox="0 0 24 24" width="14" height="14">
                        <path fill="currentColor" d="M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z" />
                    </svg>
                </button>
            `;
            
            // Delete button specific listener
            li.querySelector('.history-delete-btn').addEventListener('click', (e) => {
                e.stopPropagation(); // prevent loading item
                deleteHistoryItem(index);
            });

            // Container reuse listener
            li.addEventListener('click', () => {
                expression = item.expr;
                isEvaluated = false;
                updateDisplay();
                toggleHistoryDrawer();
            });

            historyList.appendChild(li);
        });
    };

    const saveHistoryItem = (expr, res) => {
        // Prevent duplicate entries
        if (history.length > 0 && history[0].expr === expr && history[0].res === res) return;
        
        history.unshift({ expr, res });
        // Limit to 50 items
        if (history.length > 50) history.pop();
        
        localStorage.setItem('calc-history', JSON.stringify(history));
        renderHistory();
    };

    const deleteHistoryItem = (idx) => {
        playClickSynth();
        history.splice(idx, 1);
        localStorage.setItem('calc-history', JSON.stringify(history));
        renderHistory();
    };

    const clearAllHistory = () => {
        playClickSynth();
        history = [];
        localStorage.removeItem('calc-history');
        renderHistory();
    };

    const toggleHistoryDrawer = () => {
        playClickSynth();
        historyDrawer.classList.toggle('open');
        if (historyDrawer.classList.contains('open')) {
            renderHistory();
        }
    };

    toggleHistoryBtn.addEventListener('click', toggleHistoryDrawer);
    closeHistoryBtn.addEventListener('click', toggleHistoryDrawer);
    clearAllHistoryBtn.addEventListener('click', clearAllHistory);

    // Initial setups
    updateDisplay();
});
