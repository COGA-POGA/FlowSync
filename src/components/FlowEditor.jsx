import React, { useCallback, useState, useEffect, useRef } from 'react';
import ReactFlow, {
    addEdge,
    applyNodeChanges,
    applyEdgeChanges,
    MiniMap,
    Controls,
    Background,
} from 'react-flow-renderer';
import { io } from 'socket.io-client';

const initialNodes = [
    {
        id: '1',
        type: 'input',
        data: { label: 'Start' },
        position: { x: 250, y: 5 },
    },
    {
        id: '2',
        data: { label: 'Process' },
        position: { x: 100, y: 100 },
    },
];

const initialEdges = [];

function FlowEditor() {
    const [nodes, setNodes] = useState(initialNodes);
    const [edges, setEdges] = useState(initialEdges);
    const [history, setHistory] = useState([]);
    const [future, setFuture] = useState([]);
    const socketRef = useRef(null);
    // Add to state
    const [selectedNodeId, setSelectedNodeId] = useState(null);
    const [nodeLabel, setNodeLabel] = useState('');

    // Handle node click
    const onNodeClick = (event, node) => {
        setSelectedNodeId(node.id);
        setNodeLabel(node.data.label);
    };

    // Update label
    const renameNode = () => {
        const updatedNodes = nodes.map((node) =>
            node.id === selectedNodeId ? { ...node, data: { ...node.data, label: nodeLabel } } : node
        );
        setNodes(updatedNodes);
        updateHistory(updatedNodes, edges);
        setSelectedNodeId(null);
    };


    useEffect(() => {
        socketRef.current = io('http://localhost:3001');

        socketRef.current.on('flow-update', (data) => {
            setNodes(data.nodes);
            setEdges(data.edges);
        });

        return () => {
            socketRef.current.disconnect();
        };
    }, []);

    const syncFlow = (updatedNodes, updatedEdges) => {
        if (socketRef.current) {
            socketRef.current.emit('flow-update', {
                nodes: updatedNodes,
                edges: updatedEdges,
            });
        }
    };

    const updateHistory = (newNodes, newEdges) => {
        setHistory((prev) => [...prev, { nodes, edges }]);
        setFuture([]);
        syncFlow(newNodes, newEdges);
    };

    const onNodesChange = useCallback((changes) => {
        setNodes((nds) => {
            const updated = applyNodeChanges(changes, nds);
            updateHistory(updated, edges);
            return updated;
        });
    }, [edges]);

    const onEdgesChange = useCallback((changes) => {
        setEdges((eds) => {
            const updated = applyEdgeChanges(changes, eds);
            updateHistory(nodes, updated);
            return updated;
        });
    }, [nodes]);

    const onConnect = useCallback((params) => {
        const updatedEdges = addEdge(params, edges);
        setEdges(updatedEdges);
        updateHistory(nodes, updatedEdges);
    }, [nodes, edges]);

    const addNode = () => {
        const newNode = {
            id: `${nodes.length + 1}`,
            data: { label: `Node ${nodes.length + 1}` },
            position: { x: Math.random() * 400, y: Math.random() * 400 },
        };
        const updatedNodes = [...nodes, newNode];
        setNodes(updatedNodes);
        updateHistory(updatedNodes, edges);
    };

    const undo = () => {
        if (history.length === 0) return;
        const last = history[history.length - 1];
        setFuture((f) => [{ nodes, edges }, ...f]);
        setNodes(last.nodes);
        setEdges(last.edges);
        setHistory((h) => h.slice(0, -1));
        syncFlow(last.nodes, last.edges);
    };

    const redo = () => {
        if (future.length === 0) return;
        const next = future[0];
        setHistory((h) => [...h, { nodes, edges }]);
        setNodes(next.nodes);
        setEdges(next.edges);
        setFuture((f) => f.slice(1));
        syncFlow(next.nodes, next.edges);
    };

    const exportJSON = () => {
        const data = JSON.stringify({ nodes, edges }, null, 2);
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'flowchart.json';
        a.click();
    };

    const importJSON = (event) => {
        const fileReader = new FileReader();
        fileReader.onload = () => {
            const data = JSON.parse(fileReader.result);
            setNodes(data.nodes);
            setEdges(data.edges);
            syncFlow(data.nodes, data.edges);
        };
        fileReader.readAsText(event.target.files[0]);
    };

    return (
        <div>
            <div style={{ padding: '10px', textAlign: 'center' }}>
                <button onClick={addNode}>➕ Add Node</button>
                <button onClick={undo}>↩️ Undo</button>
                <button onClick={redo}>↪️ Redo</button>
                <button onClick={exportJSON}>📤 Export JSON</button>
                <input type="file" accept=".json" onChange={importJSON} />
            </div>
            <div style={{ width: '100%', height: '90vh' }}>

                {selectedNodeId && (
                    <div style={{ textAlign: 'center', marginBottom: '10px' }}>
                        <input
                            type="text"
                            value={nodeLabel}
                            onChange={(e) => setNodeLabel(e.target.value)}
                            placeholder="Rename node"
                        />
                        <button onClick={renameNode}>✅ Rename</button>
                    </div>
                )}

                <ReactFlow
                    nodes={nodes}
                    edges={edges}
                    onNodesChange={onNodesChange}
                    onEdgesChange={onEdgesChange}
                    onConnect={onConnect}
                    onNodeClick={onNodeClick}
                    fitView
                >
                    <MiniMap />
                    <Controls />
                    <Background />
                </ReactFlow>
            </div>
        </div>
    );
}

export default FlowEditor;
