import core from 'highlight.js/lib/core';
import bash from 'highlight.js/lib/languages/bash';
import json from 'highlight.js/lib/languages/json';
import python from 'highlight.js/lib/languages/python';
import typescript from 'highlight.js/lib/languages/typescript';
import yaml from 'highlight.js/lib/languages/yaml';

// Keep syntax highlighting isolated from other guides' shared highlight.js registry.
const hljs = core.newInstance();
for (const [name, language] of Object.entries({ bash, json, python, typescript, yaml })) {
  hljs.registerLanguage(name, language);
}

/** Highlight locally while retaining exact source whitespace and copyable text. */
export function GuideCode({ source, className }: { source: string; className: string }) {
  const language = /language-([\w-]+)/.exec(className)?.[1];
  if (!language || !hljs.getLanguage(language)) return <code className={className}>{source}</code>;
  return (
    <code
      className={`${className} hljs`}
      dangerouslySetInnerHTML={{ __html: hljs.highlight(source, { language }).value }}
    />
  );
}
