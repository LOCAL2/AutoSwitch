"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
let isTracking = true;
let statusBarItem;
let decorationType;
let debounceTimer;
let isProcessing = false;
function activate(context) {
    // Create status bar item
    statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    statusBarItem.command = 'ai-file-tracker.toggle';
    statusBarItem.tooltip = 'Click to toggle AI File Tracker';
    context.subscriptions.push(statusBarItem);
    // Create decoration type for line highlight
    decorationType = vscode.window.createTextEditorDecorationType({
        backgroundColor: 'rgba(255, 200, 0, 0.3)',
        isWholeLine: true,
        border: '1px solid rgba(255, 200, 0, 0.6)',
        overviewRulerColor: 'rgba(255, 200, 0, 0.8)',
        overviewRulerLane: vscode.OverviewRulerLane.Right,
    });
    context.subscriptions.push(decorationType);
    // Register toggle command
    const toggleCommand = vscode.commands.registerCommand('ai-file-tracker.toggle', () => {
        isTracking = !isTracking;
        updateStatusBar();
        vscode.window.showInformationMessage(`AI File Tracker: ${isTracking ? '👁 Tracking ON' : '🚫 Tracking OFF'}`);
    });
    context.subscriptions.push(toggleCommand);
    // Watch for document changes (this fires when any file is modified)
    const changeDisposable = vscode.workspace.onDidChangeTextDocument((event) => {
        if (!isTracking || isProcessing) {
            return;
        }
        if (event.contentChanges.length === 0) {
            return;
        }
        // Skip non-file schemes (settings, output, git, debug, etc.)
        const uri = event.document.uri;
        if (uri.scheme !== 'file') {
            return;
        }
        // Skip VSCode internal config files
        const fsPath = uri.fsPath.replace(/\\/g, '/');
        if (fsPath.includes('/.vscode/') ||
            fsPath.includes('/AppData/Roaming/Code/') ||
            fsPath.endsWith('settings.json') ||
            fsPath.endsWith('keybindings.json') ||
            fsPath.endsWith('launch.json') ||
            fsPath.endsWith('tasks.json') ||
            fsPath.endsWith('extensions.json')) {
            return;
        }
        const config = vscode.workspace.getConfiguration('aiFileTracker');
        const debounceDelay = config.get('debounceDelay', 300);
        // Debounce: reset timer on rapid changes
        if (debounceTimer) {
            clearTimeout(debounceTimer);
        }
        debounceTimer = setTimeout(async () => {
            await handleDocumentChange(event, config);
        }, debounceDelay);
    });
    context.subscriptions.push(changeDisposable);
    // Initialize status bar
    updateStatusBar();
    statusBarItem.show();
    console.log('AI File Tracker is now active!');
}
async function handleDocumentChange(event, config) {
    isProcessing = true;
    try {
        const document = event.document;
        const changes = event.contentChanges;
        if (changes.length === 0) {
            return;
        }
        // Use the first change to determine where to scroll
        // Sort changes by line to find the earliest modified line
        const sortedChanges = [...changes].sort((a, b) => a.range.start.line - b.range.start.line);
        const firstChange = sortedChanges[0];
        const changeLine = firstChange.range.start.line;
        const scrollBehavior = config.get('scrollBehavior', 'center');
        const highlightLine = config.get('highlightLine', true);
        const revealType = scrollBehavior === 'top'
            ? vscode.TextEditorRevealType.AtTop
            : vscode.TextEditorRevealType.InCenter;
        const changeRange = new vscode.Range(changeLine, 0, changeLine, 0);
        // Check if document is already the active editor
        const activeEditor = vscode.window.activeTextEditor;
        if (activeEditor && activeEditor.document === document) {
            // Check if the changed line is already visible
            const isLineVisible = activeEditor.visibleRanges.some((range) => range.contains(changeRange));
            if (isLineVisible) {
                // Already visible — just highlight, no need to switch
                if (highlightLine) {
                    applyHighlight(activeEditor, changeLine);
                }
                return;
            }
            // Active but not visible (scrolled away) — just scroll
            activeEditor.revealRange(changeRange, revealType);
            const position = new vscode.Position(changeLine, firstChange.range.start.character);
            activeEditor.selection = new vscode.Selection(position, position);
            if (highlightLine) {
                applyHighlight(activeEditor, changeLine);
            }
            return;
        }
        // Find if the document is open in any visible column
        let existingViewColumn;
        for (const editor of vscode.window.visibleTextEditors) {
            if (editor.document === document) {
                existingViewColumn = editor.viewColumn;
                break;
            }
        }
        // Switch to the document
        try {
            const editor = await vscode.window.showTextDocument(document, {
                preserveFocus: false,
                preview: false,
                viewColumn: existingViewColumn ?? vscode.ViewColumn.Active,
            });
            // Scroll to changed line
            editor.revealRange(changeRange, revealType);
            // Move cursor
            const position = new vscode.Position(changeLine, firstChange.range.start.character);
            editor.selection = new vscode.Selection(position, position);
            // Highlight
            if (highlightLine) {
                applyHighlight(editor, changeLine);
            }
        }
        catch (err) {
            console.error('AI File Tracker: Error showing document', err);
        }
    }
    finally {
        isProcessing = false;
    }
}
function applyHighlight(editor, line) {
    const range = new vscode.Range(line, 0, line, Number.MAX_SAFE_INTEGER);
    editor.setDecorations(decorationType, [range]);
    // Clear highlight after 2 seconds
    setTimeout(() => {
        try {
            editor.setDecorations(decorationType, []);
        }
        catch {
            // Editor may have been closed
        }
    }, 2000);
}
function updateStatusBar() {
    if (isTracking) {
        statusBarItem.text = '$(eye) AI Tracker: ON';
        statusBarItem.backgroundColor = undefined;
        statusBarItem.color = undefined;
    }
    else {
        statusBarItem.text = '$(eye-closed) AI Tracker: OFF';
        statusBarItem.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
    }
}
function deactivate() {
    if (debounceTimer) {
        clearTimeout(debounceTimer);
    }
    decorationType?.dispose();
    statusBarItem?.dispose();
}
