// A small "?" next to a label that explains a metric in plain words on hover.
import { Tooltip } from '@mantine/core';
import classes from './InfoTip.module.css';

export default function InfoTip({ text }) {
  return (
    <Tooltip label={text} multiline w={260} withArrow events={{ hover: true, focus: true, touch: true }}>
      <span className={classes.dot} tabIndex={0} role="img" aria-label={text}>
        ?
      </span>
    </Tooltip>
  );
}

// One place for all metric explanations, so they are the same everywhere.
export const EXPLAIN = {
  risk: 'Refactor-priority score from 0 to 100 (report Eq. 5.2). Higher means complicated code that many files depend on: look here first.',
  complexity: 'Cyclomatic complexity: 1 + the number of decision points (if, loops, except, and/or ...). Higher means more paths to test.',
  complexityMax: 'File complexity = the complexity of its most complex function.',
  complexitySum: 'File complexity = top-level code + all its functions added together.',
  fan_in: 'Fan-in: how many files in this project import this file. If it breaks, they can all break.',
  fan_out: 'Fan-out: how many files in this project this file imports.',
  betweenness: 'Betweenness centrality: how often this file lies on the shortest path between two other files, like a busy junction.',
  cycles: 'Circular dependency group: files that import each other in a loop (A uses B, B uses A).',
};
