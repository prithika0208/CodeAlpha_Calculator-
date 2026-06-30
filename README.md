# Quantum Calc - Modern Advanced Calculator

Quantum Calc is a premium, fully responsive, glassmorphic Calculator Web Application built with HTML, CSS, and Vanilla JavaScript. It offers a futuristic neon-accented UI and advanced scientific capabilities, complete with realistic audio click synthesis.

## Features

### Core Operations
*   Addition (`+`), Subtraction (`-`), Multiplication (`×`), Division (`÷`)
*   Decimal inputs and absolute percentage calculations (`%`)
*   Nested Parentheses support: `(`, `)`
*   Toggle positive/negative sign: `±`
*   Delete last key (`⌫`) and clear expression (`AC`)

### Scientific & Advanced Operations
*   Exponentiation/Power (`^`)
*   Square (`x²`)
*   Square Root (`√`)
*   Modular arithmetic (`mod`)
*   Universal constants: Pi (`π`) and Euler's Number (`e`)
*   Random floating point generator (`Rand`)

### Premium User Experience
*   **Aesthetics**: Sleek glassmorphism overlay on floating panels, customizable radial background glow, and smooth animations.
*   **Themes**: Dark Mode, Light Mode, Neon Glow Theme, Amethyst Purple Theme, and Oceanic Blue Theme.
*   **Real-time Preview**: Calculation evaluates instantly on screen while typing before hitting `=`.
*   **Audio tap feedback**: Built-in sound effects synthetically generated through the **Web Audio API** (no loading required). Can be toggled on/off.
*   **History Panel**: Slide-out tray storing previous calculations. Saved values persist across tabs using local storage. Click any history node to reload the expression back into the active calculator display!
*   **Copy & Paste**: Fast clipboard utility controls to copy evaluation output or paste mathematical expressions.
*   **Interactive Input Error Shake**: The calculator shakes upon executing invalid syntax or division by zero.

## Keyboard Map Shortcuts

Operate the calculator entirely with your keyboard:

| Action / Math Symbol | Keyboard Key |
| :--- | :--- |
| **0 - 9** | `0` to `9` |
| **Decimal Point** | `.` |
| **Addition** | `+` |
| **Subtraction** | `-` |
| **Multiplication** | `*` |
| **Division** | `/` |
| **Modulus / Percentage** | `%` |
| **Parentheses** | `(` or `)` |
| **Exponentiation** | `^` |
| **Equals / Calculate** | `Enter` or `=` |
| **Backspace (Delete character)** | `Backspace` |
| **Clear all (AC)** | `Escape` or `c` / `C` |

When a key is typed, the calculator displays a quick toast notification "Keyboard Active" and highlights the corresponding button on the screen!

## Project File Structure

```text
calculator/
│
├── index.html       # Primary UI structure
├── style.css        # Responsive layouts, animations and theme definitions
├── script.js        # Calculator parsing engine and UI interaction script
│
├── assets/          # Subdirectories for static assets
│   ├── sounds/      
│   ├── icons/       
│   └── images/      
│
└── README.md        # Documentation
```

## Internal Parser Logic
The calculator is powered by a custom **Shunting-Yard Parser** that converts infix expressions to Reverse Polish Notation (RPN). It evaluates expressions in `O(N)` time and prevents safety/arbitrary code execution bugs commonly associated with using `eval`.

*   Implicit multiplication: typing `2(3+5)` or `2π` automatically inserts a multiplication token in the background (`2 * (3+5)` or `2 * π`).
*   Decimal point checks: prevents entering more than one decimal point inside a single operand number.
*   Formatting logic: uses `Intl.NumberFormat` locale commas for visual numbers but evaluates raw values under the hood for accurate computations. Floating point calculations are rounded to a maximum of 12 decimal places to resolve issues like `0.1 + 0.2`.
