import React from "react";

// What a note shows while the Lexical chunk loads: the saved rich content,
// drawn as the same elements and theme classes the editor produces, so
// nothing moves when the editor takes over. No Lexical imports - this has to
// stay out of the editor's chunk. Falls back to the plaintext mirror when
// the rich content can't be read.

interface SerializedNode {
  type: string;
  children?: SerializedNode[];
  text?: string;
  /** Bitmask on text nodes, alignment string on element nodes. */
  format?: number | string;
  style?: string;
  direction?: "ltr" | "rtl" | null;
  indent?: number;
  tag?: string;
  listType?: "bullet" | "number" | "check";
  start?: number;
  value?: number;
  checked?: boolean;
  url?: string;
  rel?: string | null;
  target?: string | null;
  title?: string | null;
}

// Lexical's text format bits.
const BOLD = 1;
const ITALIC = 2;
const STRIKETHROUGH = 4;
const UNDERLINE = 8;
const CODE = 16;
const SUBSCRIPT = 32;
const SUPERSCRIPT = 64;
const HIGHLIGHT = 128;

/** Lexical stores inline styles as a CSS declaration string. */
const parseStyle = (css?: string): React.CSSProperties | undefined => {
  if (!css) return undefined;
  const out: Record<string, string> = {};
  for (const declaration of css.split(";")) {
    const colon = declaration.indexOf(":");
    if (colon < 0) continue;
    const prop = declaration.slice(0, colon).trim();
    const value = declaration.slice(colon + 1).trim();
    if (!prop || !value) continue;
    const key = prop.startsWith("--")
      ? prop
      : prop.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
    out[key] = value;
  }
  return out as React.CSSProperties;
};

/** Alignment and indent, as Lexical's reconciler writes them. */
const blockStyle = (node: SerializedNode): React.CSSProperties | undefined => {
  const style: Record<string, string> = {};
  if (typeof node.format === "string" && node.format) {
    style.textAlign = node.format;
  }
  if (node.indent) {
    style.paddingInlineStart = `calc(${node.indent} * var(--lexical-indent-base-value, 40px))`;
  }
  return Object.keys(style).length ? (style as React.CSSProperties) : undefined;
};

const renderText = (node: SerializedNode, key: number): React.ReactNode => {
  const format = typeof node.format === "number" ? node.format : 0;
  const classes = [
    format & BOLD && "ne-bold",
    format & ITALIC && "ne-italic",
    format & STRIKETHROUGH && "ne-strike",
    format & UNDERLINE && "ne-underline",
    format & HIGHLIGHT && "ne-highlight",
  ]
    .filter(Boolean)
    .join(" ");
  const Inner = format & BOLD ? "strong" : format & ITALIC ? "em" : "span";
  const inner = (
    <Inner
      key={key}
      className={classes || undefined}
      style={parseStyle(node.style)}
      data-lexical-text="true"
    >
      {node.text}
    </Inner>
  );
  const Outer =
    format & CODE
      ? "code"
      : format & HIGHLIGHT
        ? "mark"
        : format & SUBSCRIPT
          ? "sub"
          : format & SUPERSCRIPT
            ? "sup"
            : null;
  return Outer ? <Outer key={key}>{inner}</Outer> : inner;
};

/** Children of a block, with the <br> Lexical puts in an empty block (or
 *  after a trailing line break) so the line keeps its height. */
const renderChildren = (node: SerializedNode): React.ReactNode[] => {
  const children = node.children ?? [];
  const out = children.map(renderNode);
  const last = children[children.length - 1];
  if (!last || last.type === "linebreak") out.push(<br key="trailing" />);
  return out;
};

const renderListItem = (
  node: SerializedNode,
  key: number,
  listType: SerializedNode["listType"],
): React.ReactNode => {
  const nested = node.children?.[0]?.type === "list";
  const check = listType === "check" && !nested;
  const className = nested
    ? "ne-li ne-nested-li"
    : check
      ? `ne-li ${node.checked ? "ne-li-checked" : "ne-li-unchecked"}`
      : "ne-li";
  return (
    <li
      key={key}
      value={node.value}
      className={className}
      dir={node.direction ?? undefined}
      style={blockStyle({ ...node, indent: 0 })}
      {...(check
        ? { role: "checkbox", "aria-checked": node.checked === true }
        : {})}
    >
      {nested ? node.children!.map(renderNode) : renderChildren(node)}
    </li>
  );
};

function renderNode(node: SerializedNode, key: number): React.ReactNode {
  const dir = node.direction ?? undefined;
  switch (node.type) {
    case "text":
    case "tab":
      return renderText(node, key);
    case "linebreak":
      return <br key={key} />;
    case "paragraph":
      return (
        <p key={key} className="ne-p" dir={dir} style={blockStyle(node)}>
          {renderChildren(node)}
        </p>
      );
    case "heading": {
      const Tag = (["h1", "h2", "h3"].includes(node.tag ?? "")
        ? node.tag
        : "h1") as "h1" | "h2" | "h3";
      return (
        <Tag key={key} className={`ne-${Tag}`} dir={dir} style={blockStyle(node)}>
          {renderChildren(node)}
        </Tag>
      );
    }
    case "quote":
      return (
        <blockquote key={key} className="ne-quote" dir={dir} style={blockStyle(node)}>
          {renderChildren(node)}
        </blockquote>
      );
    case "list": {
      const items = (node.children ?? []).map((item, i) =>
        renderListItem(item, i, node.listType),
      );
      return node.listType === "number" ? (
        <ol key={key} className="ne-ol" start={node.start} dir={dir}>
          {items}
        </ol>
      ) : (
        <ul key={key} className="ne-ul" dir={dir}>
          {items}
        </ul>
      );
    }
    case "link":
    case "autolink":
      return (
        <a
          key={key}
          className="ne-link"
          href={node.url}
          rel={node.rel ?? undefined}
          target={node.target ?? undefined}
          title={node.title ?? undefined}
        >
          {(node.children ?? []).map(renderNode)}
        </a>
      );
    case "horizontalrule":
      return <hr key={key} className="ne-hr" />;
    default:
      return node.children ? (
        <React.Fragment key={key}>{node.children.map(renderNode)}</React.Fragment>
      ) : null;
  }
}

const readRoot = (richContent: string | undefined): SerializedNode | null => {
  if (!richContent) return null;
  try {
    const root = (JSON.parse(richContent) as { root?: SerializedNode }).root;
    return root && Array.isArray(root.children) ? root : null;
  } catch {
    return null;
  }
};

export const NotePreview: React.FC<{
  richContent: string | undefined;
  content: string;
}> = ({ richContent, content }) => {
  const root = readRoot(richContent);
  if (!root) {
    return <div className="notes-textarea notes-static-preview">{content}</div>;
  }
  // Lexical writes the same two styles onto its root element.
  return (
    <div
      className="notes-textarea notes-editor"
      style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}
    >
      {root.children!.map(renderNode)}
    </div>
  );
};
