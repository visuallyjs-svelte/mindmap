<script>
  import { setContext, onMount } from 'svelte';
  import './mindmap.css';
  import {
    BowtieLayout,
    registerParser,
    registerExporter,
    uuid,
    EVENT_GRAPH_CLEARED,
    CONNECTOR_TYPE_STRAIGHT,
    AnchorLocations,
    EVENT_CANVAS_CLICK,
    EVENT_UNDO,
    EVENT_REDO,
  } from '@visuallyjs/browser-ui';
  import {
    SurfaceProvider,
    SurfaceComponent,
    ControlsComponent,
    MiniviewComponent,
  } from '@visuallyjs/browser-ui-svelte';
  import { LEFT, RIGHT, SUBTOPIC, MAIN } from './definitions';
  import { MINDMAP_JSON, mindmapJsonExporter, mindmapJsonParser } from './parser';
  import Inspector from './InspectorComponent.svelte';
  import MermaidModal from './MermaidModal.svelte';
  import RootNode from './RootNode.svelte';
  import TopicNode from './TopicNode.svelte';
  let props = $props();
  let initialized = $state.raw(false);
  let model = $state.raw(null);
  let diagramRef = $state.raw(null);
  let suppressClearDefault = $state.raw(false);
  registerParser(MINDMAP_JSON, mindmapJsonParser);
  registerExporter(MINDMAP_JSON, mindmapJsonExporter);

  // assign the model ref on load
  onMount(() => {
    if (!initialized) {
      initialized = true;
      const diagram = diagramRef.getSurface();
      model = diagram.model;
      model.bind(EVENT_UNDO, relayout);
      model.bind(EVENT_REDO, relayout);

      // bind to graph cleared event and add a new main node, then center it.
      // the Mindmap always has a center node.
      model.bind(EVENT_GRAPH_CLEARED, () => {
        if (suppressClearDefault) return;
        model.addNode({
          id: uuid(),
          type: MAIN,
          left: [],
          right: [],
          label: 'Main',
        });
        diagram.zoomToFit();
      });
      model.load({
        url: props.url,
        type: MINDMAP_JSON,
      });
    }
  });
  function addChild(vertex, direction) {
    // for edges from the main node, we attach them to a port on the node, because the main node can
    // have `left` and `right` edges. For subtopic nodes we attach directly to the node. So this code tests
    // for a matching port and uses it as the source if found, otherwise it uses the source node.
    const source = vertex;
    const payload = {
      id: uuid(),
      parentId: vertex.id,
      label: 'New subtopic',
      children: [],
      type: SUBTOPIC,
      direction,
    };
    model.transaction(() => {
      const node = model.addNode(payload);
      model.addEdge({
        source,
        target: node,
      });
    });
  }
  function deleteVertex(vertex) {
    // select the node that was clicked and all of its descendants (we get a Selection object back)
    const nodeAndDescendants = model.selectDescendants(vertex, true);
    // inside a transaction, remove everything in that selection from the model (including edges to each of the nodes).
    // we do this inside a transaction so we can undo the whole operation as one unit.
    model.transaction(() => {
      model.remove(nodeAndDescendants);
    });
    relayout();
  }
  function relayout() {
    requestAnimationFrame(() => {
      diagramRef?.getSurface()?.relayout();
    });
  }
  function showInfo(vertex) {
    model.setSelection(vertex);
  }
  let view = $derived({
    nodeTypes: {
      main: {
        component: RootNode,
      },
      subtopic: {
        component: TopicNode,
      },
    },
  });
  let options = $derived({
    // in this app, elements are not draggable; they are fixed by the layout.

    // after load, zoom the display so all nodes are visible.
    zoomToFit: true,
    // Run a relayout whenever a new edge is established, which happens programmatically when the user adds a new subtopic.
    relayoutOnEdgeConnect: true,
    // for the purposes of testing. Without this the right mouse button is disabled by default.
    consumeRightClick: false,
    // Use a bowtie layout.
    layout: {
      type: BowtieLayout.type,
      options: {
        getRootNode: (ds) => ds.getNodes().filter((d) => d.data.type === MAIN)[0],
        getUpstream: (ds, v) =>
          v
            .getAllEdges()
            .filter((e) => e.target.data.direction === LEFT)
            .map((e) => e.target),
        getDownstream: (ds, v) =>
          v
            .getAllEdges()
            .filter((e) => e.target.data.direction === RIGHT)
            .map((e) => e.target),
      },
    },
    edges: {
      connector: {
        type: CONNECTOR_TYPE_STRAIGHT,
        options: {
          stub: 20,
        },
      },
      anchor: [AnchorLocations.Left, AnchorLocations.Right],
    },
    events: {
      [EVENT_CANVAS_CLICK]: () => model.clearSelection(),
    },
    vertices: {
      draggable: false,
    },
  });
  setContext('mindmap', {
    addChild,
    showInfo,
    deleteVertex,
  });
</script>

<div class="vjs-mindmap">
  <SurfaceProvider>
    <div class="vjs-mindmap-canvas">
      <SurfaceComponent
        options={{
          ...options,
          vertices: {
            ...options.vertices,
            ...view,
          },
        }}
        bind:this={diagramRef}
      ></SurfaceComponent><ControlsComponent></ControlsComponent><MiniviewComponent></MiniviewComponent>
    </div>
    <div class="vjs-mindmap-rhs">
      <div class="description">
        <h3>Mindmap Builder</h3>
        <ul>
          <li>Click the note icon in the upper left to inspect/edit a node.</li>
          <li>Click the X button to delete a node</li>
          <li>
            Click the + button to add a new subtopic. Subtopics can be added to the left or right of the main
            node.
          </li>
        </ul>
        <MermaidModal
          onExport={() =>
            model?.exportData({
              type: MINDMAP_JSON,
            })}
          onImport={(data) => {
            if (!model) return;
            suppressClearDefault = true;
            model.clear();
            suppressClearDefault = false;
            model.load({
              data,
              type: MINDMAP_JSON,
            });
            relayout();
            setTimeout(() => diagramRef?.getSurface()?.zoomToFit(), 0);
          }}
        ></MermaidModal>
      </div>
      <hr />
      <Inspector></Inspector>
    </div>
  </SurfaceProvider>
</div>
