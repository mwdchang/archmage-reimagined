<template>
  <div ref="container" class="graph-container"></div>
</template>

<script lang="ts" setup>
import { Application, Container, Graphics, Rectangle, Text } from 'pixi.js';
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { SkillGraph } from 'shared/src/skills';
import { Mage } from 'shared/src/mage';
import { layoutSkillGraph, dagreBoundingBox } from '@/util/graph';
import { getSkillById } from 'engine/src/base/references';

const props = defineProps<{
  graph: SkillGraph;
  mage: Mage;
}>();

const emit = defineEmits<{
  (e: 'addSkill', skillId: string): void;
  (e: 'viewSkill', skillId: string): void;
}>();

type Point = { x: number; y: number };
type Flow = {
  points: Point[];
  color: number;
  phase: number;
  speed: number;
};
const container = ref<HTMLDivElement | null>(null);
const app = new Application();
let initialized = false;
let disposed = false;
let observer: ResizeObserver | undefined;
let root: Container | undefined;
let edgeLayer: Graphics | undefined;
let riverLayer: Graphics | undefined;
let flows: Flow[] = [];
let elapsed = 0;
let viewWidth = 720;
let viewHeight = 760;

const SCHOOL_COLORS: Record<string, number> = {
  ascendant: 0xd8c58a,
  verdant: 0x91a978,
  eradication: 0xc47b5e,
  nether: 0xa58ab7,
  phantasm: 0x83b6bd,
};
const INK = 0xe8d9b0;
const BRASS = 0x9c7938;

const wrapLabel = (label: string | undefined) => {
  if (!label) return ['???'];
  const lines: string[] = [];
  let current = '';
  for (const word of label.split(' ')) {
    if (current && current.length + word.length > 15) {
      lines.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) lines.push(current);
  return lines;
};

const wrapDescription = (description: string | undefined) => {
  if (!description) return [];
  const lines: string[] = [];
  let current = '';
  for (const word of description.split(' ')) {
    if (current && current.length + word.length > 27) {
      lines.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) lines.push(current);
  return lines;
};

const smoothPoints = (points: Point[]) => {
  if (points.length < 3) return points;
  const smooth: Point[] = [];
  const steps = 8;

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    for (let step = 0; step < steps; step++) {
      const t = step / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      smooth.push({
        x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }

  smooth.push(points[points.length - 1]);
  return smooth;
};

const trace = (graphics: Graphics, points: Point[]) => {
  if (!points.length) return graphics;
  graphics.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    graphics.lineTo(points[i].x, points[i].y);
  }
  return graphics;
};

const pointOnPath = (points: Point[], progress: number): Point => {
  const index = Math.min(points.length - 1, Math.floor(progress * (points.length - 1)));
  const nextIndex = Math.min(points.length - 1, index + 1);
  const mix = progress * (points.length - 1) - index;
  const from = points[index];
  const to = points[nextIndex];
  return {
    x: from.x + (to.x - from.x) * mix,
    y: from.y + (to.y - from.y) * mix,
  };
};

const setStageScale = () => {
  if (!root || !app.renderer) return;
  const scale = Math.min(app.screen.width / viewWidth, app.screen.height / viewHeight);
  root.scale.set(scale);
  root.position.set(
    (app.screen.width - viewWidth * scale) / 2,
    (app.screen.height - viewHeight * scale) / 2,
  );
};

const drawAnimation = (time: number) => {
  if (!riverLayer) return;
  riverLayer.clear();

  for (const flow of flows) {
    const animatedPoints = flow.points.map((point, index) => {
      const previous = flow.points[Math.max(index - 1, 0)];
      const next = flow.points[Math.min(index + 1, flow.points.length - 1)];
      const dx = next.x - previous.x;
      const dy = next.y - previous.y;
      const length = Math.sqrt(dx * dx + dy * dy) || 1;
      const progress = index / Math.max(1, flow.points.length - 1);
      const wave = Math.sin(progress * 9 - time * 0.72 + flow.phase) * 6.4
        + Math.sin(progress * 17 + time * 0.48 + flow.phase * 1.7) * 2.8;
      return {
        x: point.x - (dy / length) * wave,
        y: point.y + (dx / length) * wave,
      };
    });

    const drawVariableStroke = (baseWidth: number, variation: number, alpha: number, phaseOffset: number) => {
      for (let i = 0; i < animatedPoints.length - 1; i++) {
        const from = animatedPoints[i];
        const to = animatedPoints[i + 1];
        const position = (i + 0.5) / (animatedPoints.length - 1);
        const widthWave = Math.sin(position * Math.PI * 4 - time * 0.85 + flow.phase + phaseOffset);
        const width = baseWidth + variation * (0.5 + widthWave * 0.5);
        riverLayer!
          .moveTo(from.x, from.y)
          .lineTo(to.x, to.y)
          .stroke({ color: flow.color, width, alpha, cap: 'round', join: 'round' });
      }
    };

    // Closely spaced round-capped strokes blend into a continuous, changing-width current.
    drawVariableStroke(6, 13.8, 0.16, 0);
    drawVariableStroke(3, 9.6, 0.52, 1.2);

    // Soft, traveling plasma beads with short tails.
    for (let bead = 0; bead < 4; bead++) {
      const progress = (time * flow.speed + flow.phase + bead / 4) % 1;
      const visibleProgress = 0.06 + progress * 0.88;
      for (let tail = 2; tail >= 0; tail--) {
        const tailProgress = Math.max(0.015, visibleProgress - tail * 0.018);
        const position = pointOnPath(flow.points, tailProgress);
        const alpha = (1 - tail * 0.27) * (0.76 + (Math.sin(time * 2 + bead + flow.phase) + 1) * 0.12);
        const radius = 2.4 - tail * 0.45;
        riverLayer.circle(position.x, position.y, radius * 2.2).fill({ color: flow.color, alpha: alpha * 0.1 });
        riverLayer.circle(position.x, position.y, radius).fill({ color: flow.color, alpha: alpha * 0.58 });
        riverLayer.circle(position.x, position.y, radius * 0.4).fill({ color: 0xfff2cb, alpha: alpha * 0.78 });
      }
    }
  }

};

const addNode = (nodeId: string, nodeInfo: any, nodeLayer: Container, color: number) => {
  const width = nodeInfo.width as number;
  const height = nodeInfo.height as number;
  const hasSkill = Boolean(props.mage.skills[nodeId]);
  const skill = getSkillById(nodeId);
  const currentLevel = props.mage.skills[nodeId] ?? 0;
  const prerequisitesMet = Object.entries(skill!.prereqs).every(([prerequisiteId, requiredLevel]) =>
    (props.mage.skills[prerequisiteId] ?? 0) >= requiredLevel,
  );
  const canIncrease = prerequisitesMet
    && props.mage.skillPoints > 0
    && currentLevel < skill!.maxLevel;
  const node = new Container();
  node.position.set(nodeInfo.x, nodeInfo.y);
  nodeLayer.addChild(node);

  const frame = new Graphics()
    .roundRect(-width / 2, -height / 2, width, height, 8)
    .fill({ color: hasSkill ? 0x302414 : 0x1b150e })
    .stroke({ color: hasSkill ? color : 0x766345, width: hasSkill ? 2 : 1.25, alpha: hasSkill ? 0.95 : 0.75 });
  node.addChild(frame);

  const corners = new Graphics();
  const left = -width / 2 + 9;
  const right = width / 2 - 9;
  const top = -height / 2 + 9;
  const bottom = height / 2 - 9;
  const corner = 8;
  corners
    .moveTo(left, top + corner).lineTo(left, top).lineTo(left + corner, top)
    .moveTo(right - corner, top).lineTo(right, top).lineTo(right, top + corner)
    .moveTo(left, bottom - corner).lineTo(left, bottom).lineTo(left + corner, bottom)
    .moveTo(right - corner, bottom).lineTo(right, bottom).lineTo(right, bottom - corner)
    .stroke({ color: hasSkill ? color : 0xa48a56, width: 1.5, alpha: hasSkill ? 0.8 : 0.58 });
  node.addChild(corners);

  const lines = wrapLabel(nodeInfo.label as string | undefined);
  const label = new Text({
    text: lines.join('\n'),
    style: {
      fontFamily: 'Noto Sans',
      fontSize: 18,
      fontWeight: '600',
      lineHeight: 21,
      fill: INK,
    },
    anchor: { x: 0, y: 0.5 },
  });
  label.position.set(-width / 2 + 20, -height / 2 + 27);
  node.addChild(label);

  const description = new Text({
    text: wrapDescription(nodeInfo.description as string | undefined).join('\n'),
    style: {
      fontFamily: 'Noto Sans',
      fontSize: 15,
      lineHeight: 17,
      fill: 0xc4ad7a,
    },
    anchor: { x: 0, y: 0 },
  });
  description.position.set(-width / 2 + 20, -height / 2 + 48);
  node.addChild(description);

  const nameTarget = new Container();
  nameTarget.eventMode = 'static';
  nameTarget.cursor = 'pointer';
  const actionX = width / 2 - 75;
  nameTarget.hitArea = new Rectangle(-width / 2, -height / 2, actionX + width / 2, height);
  nameTarget.on('pointerover', () => { label.style.fill = 0xf0c96e; });
  nameTarget.on('pointerout', () => { label.style.fill = INK; });
  nameTarget.on('pointertap', () => emit('viewSkill', nodeId));
  node.addChild(nameTarget);

  const action = new Container();
  action.position.set(actionX, 0);
  action.eventMode = canIncrease ? 'static' : 'none';
  action.cursor = canIncrease ? 'pointer' : 'default';
  action.hitArea = new Rectangle(0, -height / 2 + 2, 75, height - 4);
  const actionFace = new Graphics()
    .roundRect(0, -height / 2 + 2, 75, height - 4, 3)
    .fill({ color: canIncrease ? BRASS : 0x3a3122, alpha: canIncrease ? 0.92 : 0.6 });
  action.addChild(actionFace);
  if (canIncrease) {
    action.on('pointerover', () => {
      actionFace.clear().roundRect(0, -height / 2 + 2, 75, height - 4, 3).fill({ color: 0xd9bd72 });
    });
    action.on('pointerout', () => {
      actionFace.clear().roundRect(0, -height / 2 + 2, 75, height - 4, 3).fill({ color: BRASS, alpha: 0.92 });
    });
    action.on('pointertap', () => emit('addSkill', nodeId));
  }
  node.addChild(action);

  const divider = new Graphics()
    .moveTo(actionX, -height / 2)
    .lineTo(actionX, height / 2)
    .stroke({ color: 0x9c8454, width: 1, alpha: 0.8 });
  node.addChild(divider);

  const actionText = new Text({
    text: hasSkill ? `${currentLevel}/${skill?.maxLevel}` : canIncrease ? '+' : '',
    style: {
      fontFamily: 'Noto Sans',
      fontSize: hasSkill ? 26 : 50,
      fontWeight: '600',
      fill: INK,
      align: 'center',
    },
    anchor: 0.5,
  });
  actionText.position.set(37.5, 0);
  action.addChild(actionText);
};

const renderGraph = () => {
  if (!initialized || !root || !edgeLayer || !riverLayer) return;

  edgeLayer.clear();
  riverLayer.clear();
  flows = [];
  elapsed = 0;
  root.removeChildren().forEach((child) => child.destroy({ children: true }));

  edgeLayer = new Graphics();
  riverLayer = new Graphics();
  const nodeLayer = new Container();
  root.addChild(edgeLayer, riverLayer, nodeLayer);

  const layout = layoutSkillGraph(props.graph);
  const bbox = dagreBoundingBox(layout);
  const baseWidth = 37.8 * 20;
  const baseHeight = 38.76 * 20;
  viewWidth = Math.max(baseWidth, bbox.width + 40);
  viewHeight = Math.max(baseHeight, bbox.height + 40);
  const offsetX = (viewWidth - bbox.width) / 2 - bbox.x;
  const offsetY = (viewHeight - bbox.height) / 2 - bbox.y;

  const color = SCHOOL_COLORS[props.graph.id] ?? 0xd8c58a;

  for (const edge of layout.edges()) {
    const edgeData = layout.edge(edge);
    const sourceSkill = props.mage.skills[edge.v] ?? 0;
    const targetSkill = getSkillById(edge.w);
    const requiredLevel = targetSkill?.prereqs[edge.v] || 0;
    const unlocked = sourceSkill >= requiredLevel && sourceSkill > 0;
    const points = smoothPoints(edgeData.points.map((point: Point) => ({
      x: point.x + offsetX,
      y: point.y + offsetY,
    })));
    if (sourceSkill > 0) {
      trace(edgeLayer, points).stroke({ color, width: 12, alpha: 0.12, cap: 'round', join: 'round' });
    }

    if (unlocked) {
      trace(edgeLayer, points).stroke({ color, width: 4.5, alpha: 0.74, cap: 'round', join: 'round' });
      flows.push({ points, color, phase: flows.length * 1.71, speed: 1 / 18 });
    } else {
      // Broken, dim traces keep unavailable branches quiet.
      for (let i = 0; i < points.length - 1; i += 5) {
        edgeLayer.moveTo(points[i].x, points[i].y)
          .lineTo(points[Math.min(points.length - 1, i + 2)].x, points[Math.min(points.length - 1, i + 2)].y)
          .stroke({ color: 0xa18b61, width: 2.5, alpha: 0.3, cap: 'round' });
      }

      const midpoint = points[Math.floor(points.length / 2)];
      const requirement = new Text({
        text: `${requiredLevel} to unlock`,
        style: { fontFamily: 'Noto Sans', fontSize: 18, fill: 0xc4ad7a },
        anchor: 0.5,
      });
      requirement.position.set(midpoint.x, midpoint.y - 4);
      nodeLayer.addChild(requirement);
    }
  }

  for (const nodeId of layout.nodes()) {
    const nodeInfo = layout.node(nodeId);
    nodeInfo.x += offsetX;
    nodeInfo.y += offsetY;
    addNode(nodeId, nodeInfo, nodeLayer, color);
  }

  setStageScale();
  drawAnimation(0);
};

const initialize = async () => {
  if (!container.value) return;

  try {
    await app.init({
      resizeTo: container.value,
      backgroundAlpha: 0,
      antialias: true,
      autoDensity: true,
      resolution: window.devicePixelRatio || 1,
    });
  } catch (error) {
    console.error('Unable to initialize PixiJS skill graph', error);
    return;
  }

  if (disposed || !container.value) {
    app.destroy({ removeView: true }, { children: true });
    return;
  }

  app.canvas.className = 'skill-graph-canvas';
  container.value.appendChild(app.canvas);
  app.ticker.maxFPS = 30;
  root = new Container();
  app.stage.addChild(root);
  edgeLayer = new Graphics();
  riverLayer = new Graphics();
  initialized = true;
  renderGraph();

  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    app.ticker.add((ticker) => {
      elapsed += ticker.deltaMS / 1000;
      drawAnimation(elapsed * 1.25);
    });
  }

  observer = new ResizeObserver(() => requestAnimationFrame(setStageScale));
  observer.observe(container.value);
};

watch(() => [props.graph, props.mage], renderGraph);

onMounted(() => {
  void initialize();
});

onBeforeUnmount(() => {
  disposed = true;
  observer?.disconnect();
  if (initialized) {
    app.destroy({ removeView: true }, { children: true });
    initialized = false;
  }
});
</script>

<style scoped>
.graph-container {
  width: 37.8rem;
  height: 38.76rem;
  margin-inline: auto;
  overflow: hidden;
  position: relative;
  background-color: #100c08;
  background-image:
    repeating-radial-gradient(ellipse at 50% 48%, transparent 0 43px, #c4a15b12 44px, transparent 45px 86px),
    radial-gradient(ellipse at 50% 45%, #3b2b18 0%, #21180f 48%, #0d0a07 100%);
  border: 3px double #51452e;
  border-radius: 3px;
  box-shadow: inset 0 0 0 5px #100c08, inset 0 0 28px #000, 0 8px 24px #0009;
}

:deep(.skill-graph-canvas) {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
