<script>
  import { getContext } from 'svelte';
  import './mindmap.css';
  import { CLASS_ADD_CHILD, CLASS_MINDMAP_DELETE, CLASS_MINDMAP_INFO } from './definitions';
  let ctx = $props();
  const { addChild, showInfo, deleteVertex } = getContext('mindmap');
</script>

<div class="vjs-mindmap-subtopic vjs-mindmap-vertex">
  <div class="vjs-mindmap-title">{ctx.data.label}</div>
  <div class="vjs-mindmap-notes">{ctx.data.notes}</div>
  <div class={CLASS_MINDMAP_INFO} onclick={() => showInfo(ctx.vertex)}></div>
  <div
    class={CLASS_ADD_CHILD}
    data-direction={ctx.data.direction}
    onclick={() => addChild(ctx.vertex, ctx.data.direction)}
  ></div>
  <div class={CLASS_MINDMAP_DELETE} onclick={() => deleteVertex(ctx.vertex)}></div>
</div>
