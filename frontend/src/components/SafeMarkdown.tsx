import React from 'react';

function renderInline(text: string): React.ReactNode[] {
    const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return tokens.map((tok, i) => {
        if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
            return (
                <strong key={i} className="font-bold text-primary">
                    {tok.slice(2, -2)}
                </strong>
            );
        }
        if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
            return (
                <code key={i} className="px-1.5 py-0.5 rounded bg-muted font-mono text-[11px] text-primary">
                    {tok.slice(1, -1)}
                </code>
            );
        }
        return <React.Fragment key={i}>{tok}</React.Fragment>;
    });
}

/**
 * Safe, zero-XSS Markdown renderer for Legal AI Assistant responses.
 * Parses headings, bullet lists, numbered lists, bold, and inline code into pure React elements
 * with automatic bilingual bidi directionality (dir="auto").
 */
export const SafeMarkdown: React.FC<{ content: string; inverted?: boolean }> = ({ content, inverted = false }) => {
    const lines = (content || '').split('\n');
    const blocks: React.ReactNode[] = [];
    let listItems: string[] = [];

    const flushList = (keyPrefix: string) => {
        if (listItems.length === 0) return;
        blocks.push(
            <ul key={`${keyPrefix}-ul`} className="list-disc ps-5 space-y-1.5 my-1.5">
                {listItems.map((item, idx) => (
                    <li key={idx} dir="auto" className="leading-relaxed">
                        {inverted ? item : renderInline(item)}
                    </li>
                ))}
            </ul>
        );
        listItems = [];
    };

    lines.forEach((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
            flushList(`empty-${idx}`);
            return;
        }
        if (line.startsWith('- ') || line.startsWith('* ')) {
            listItems.push(line.slice(2).trim());
            return;
        }
        flushList(`line-${idx}`);
        if (line.startsWith('### ')) {
            blocks.push(
                <h4 key={idx} dir="auto" className="font-serif font-bold text-sm mt-2 mb-1">
                    {inverted ? line.slice(4) : renderInline(line.slice(4))}
                </h4>
            );
            return;
        }
        blocks.push(
            <p key={idx} dir="auto" className="leading-relaxed my-1">
                {inverted ? line : renderInline(line)}
            </p>
        );
    });

    flushList('end');
    return <div className="space-y-1">{blocks}</div>;
};

export default SafeMarkdown;
