<script>
  import { getContext } from 'svelte';
  import './mindmap.css';
  import { CLASS_ADD_CHILD, CLASS_MINDMAP_INFO, LEFT, RIGHT } from './definitions';
  let ctx = $props();
  const { addChild, showInfo, deleteVertex } = getContext('mindmap');
</script>

<div class="vjs-mindmap-main vjs-mindmap-vertex">
  <div class="vjs-mindmap-title">{ctx.data.label}</div>
  <div class="vjs-mindmap-notes">{ctx.data.notes}</div>
  <div class={CLASS_MINDMAP_INFO} onclick={() => showInfo(ctx.vertex)}></div>
  <div class={CLASS_ADD_CHILD} data-direction={LEFT} onclick={() => addChild(ctx.vertex, LEFT)}></div>
  <div class={CLASS_ADD_CHILD} data-direction={RIGHT} onclick={() => addChild(ctx.vertex, RIGHT)}></div>
</div>
