function cleanLabel(text) {
    return String(text ?? "")
        .replace(/\r?\n/g, " ")
        .trim();
}

function stripMermaidShape(raw) {
    let s = raw.trim();
    // Strip optional leading node id before shape delimiter (e.g., root((Label)) or id[Label])
    const withId = s.match(/^[A-Za-z0-9_-]+(\(\([\s\S]*\)\)|\(\[[\s\S]*\]\)|\)\][\s\S]*\[\(|\)\)|\[\[[\s\S]*\]\]|\{\{[\s\S]*\}\}|\([\s\S]*\)|\[[\s\S]*\])$/);
    if (withId) {
        s = withId[1];
    }
    const wrappers = [
        [/^\(\(([\s\S]*)\)\)$/, 1],
        [/^\)\)([\s\S]*)\(\($/, 1],
        [/^\(\[([\s\S]*)\]\)$/, 1],
        [/^\[\[([\s\S]*)\]\]$/, 1],
        [/^\{\{([\s\S]*)\}\}$/, 1],
        [/^\(([\s\S]*)\)$/, 1],
        [/^\[([\s\S]*)\]$/, 1]
    ];
    for (const [re, grp] of wrappers) {
        const m = s.match(re);
        if (m) {
            s = m[grp].trim();
            break;
        }
    }
    if ((s.startsWith("\"") && s.endsWith("\"")) || (s.startsWith("'") && s.endsWith("'"))) {
        s = s.slice(1, -1);
    }
    return s.replace(/<br\s*\/?>/gi, " ").trim();
}

/**
 * Exports a VisuallyJS mindmap JSON (`model.exportData({ type: "mindmap-json" })`)
 * to Mermaid `mindmap` syntax.
 */
export function exportMermaid(json) {
    const root = json?.data;
    if (!root) return "mindmap\n  root((Main))\n";

    const lines = ["mindmap"];
    const rootLabel = cleanLabel(root.label || "Main");
    lines.push(`  root((${rootLabel}))`);

    const emitChildren = (children, depth) => {
        if (!Array.isArray(children)) return;
        const indent = "  ".repeat(depth);
        for (const child of children) {
            const label = cleanLabel(child.label || child.id || "Topic");
            lines.push(`${indent}${label}`);
            emitChildren(child.children, depth + 1);
        }
    };

    emitChildren(root.right, 2);
    emitChildren(root.left, 2);

    return lines.join("\n") + "\n";
}

/**
 * Parses Mermaid `mindmap` indentation syntax into VisuallyJS `mindmap-json`
 * format (`{ name, data: { id, label, notes, left, right } }`).
 */
export function importMermaid(text) {
    const rawLines = String(text ?? "").split(/\r?\n/);
    const warnings = [];

    let startIdx = 0;
    while (startIdx < rawLines.length && rawLines[startIdx].trim() === "") startIdx++;
    if (rawLines[startIdx]?.trim() === "---") {
        const endFm = rawLines.findIndex((l, idx) => idx > startIdx && l.trim() === "---");
        if (endFm > startIdx) startIdx = endFm + 1;
    }

    let seq = 1;
    let rootNode = null;
    const stack = []; // [{ indent, node }]

    for (let i = startIdx; i < rawLines.length; i++) {
        const raw = rawLines[i].replace(/\t/g, "  ");
        const trimmed = raw.trim();
        if (!trimmed || trimmed.startsWith("%%") || /^mindmap$/i.test(trimmed)) {
            continue;
        }
        if (/^::icon\(/i.test(trimmed) || /^:::/.test(trimmed)) {
            continue;
        }

        const indent = raw.search(/\S/);
        const label = stripMermaidShape(trimmed);
        if (!label) continue;

        const node = {
            id: `mm-${seq++}`,
            label,
            notes: "",
            children: []
        };

        if (!rootNode) {
            rootNode = node;
            stack.push({ indent, node });
            continue;
        }

        while (stack.length > 1 && stack[stack.length - 1].indent >= indent) {
            stack.pop();
        }
        stack[stack.length - 1].node.children.push(node);
        stack.push({ indent, node });
    }

    if (!rootNode) {
        warnings.push("No root node found in Mermaid mindmap.");
        return { data: null, warnings };
    }

    // Split top-level branches across right and left for balanced BowtieLayout
    const topChildren = rootNode.children;
    const splitAt = Math.ceil(topChildren.length / 2);
    const right = topChildren.slice(0, splitAt);
    const left = topChildren.slice(splitAt);

    return {
        data: {
            name: "mindmap",
            data: {
                id: rootNode.id,
                label: rootNode.label,
                notes: "",
                right,
                left
            }
        },
        warnings
    };
}
