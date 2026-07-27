import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ethers } from 'ethers';
import contractABI from './plexus_abi.json';

const CONTRACT_ADDRESS = "0x5FEFf6548bC1b8674A93636692D64a2df227de98";

// Native background component with SVG blockchain topology
const CyberGridBackground = () => {
    const nodes = React.useMemo(() => [...Array(15)].map(() => ({
        startX: Math.random() * 100,
        startY: Math.random() * 100,
        endX: Math.random() * 100,
        endY: Math.random() * 100,
    })), []);

    return (
        <div style={{
            position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
            zIndex: 0, backgroundColor: '#050505',
            backgroundImage: `
                linear-gradient(rgba(0, 255, 65, 0.07) 1px, transparent 1px),
                linear-gradient(90deg, rgba(0, 255, 65, 0.07) 1px, transparent 1px)
            `,
            backgroundSize: '40px 40px',
            pointerEvents: 'none'
        }}>
            <svg width="100%" height="100%" style={{ position: 'absolute', top: 0, left: 0 }}>
                {nodes.map((node, i) => {
                    const nextNode = nodes[(i + 1) % nodes.length];
                    const animationProps = { 
                        duration: 100,
                        repeat: Infinity, 
                        ease: "linear" 
                    };

                    return (
                        <g key={i}>
                            {/* Connection Link */}
                            <motion.line
                                stroke="rgba(0, 255, 65, 0.15)"
                                strokeWidth="1.5"
                                strokeDasharray="4 4"
                                animate={{
                                    x1: [`${node.startX}vw`, `${node.endX}vw`, `${node.startX}vw`],
                                    y1: [`${node.startY}vh`, `${node.endY}vh`, `${node.startY}vh`],
                                    x2: [`${nextNode.startX}vw`, `${nextNode.endX}vw`, `${nextNode.startX}vw`],
                                    y2: [`${nextNode.startY}vh`, `${nextNode.endY}vh`, `${nextNode.startY}vh`],
                                }}
                                transition={animationProps}
                            />
                            
                            {/* Block Node */}
                            <motion.rect
                                width="14"
                                height="14"
                                fill="rgba(0, 255, 65, 0.02)"
                                stroke="rgba(0, 255, 60, 0.30)"
                                strokeWidth="1.5"
                                animate={{
                                    x: [`${node.startX}vw`, `${node.endX}vw`, `${node.startX}vw`],
                                    y: [`${node.startY}vh`, `${node.endY}vh`, `${node.startY}vh`],
                                    rotate: [0, 180, 360]
                                }}
                                transition={animationProps}
                                style={{ transformOrigin: 'center' }}
                            />
                        </g>
                    );
                })}
            </svg>
        </div>
    );
};

export default function App() {
    const [activeTab, setActiveTab] = useState('anchor');
    const [fileHash, setFileHash] = useState(null);
    const [txStatus, setTxStatus] = useState("");
    const [auditData, setAuditData] = useState(null);

    const generateSHA256 = async (file) => {
        const arrayBuffer = await file.arrayBuffer();
        const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        return "0x" + hashHex;
    };

    const handleAnchor = async (event) => {
        const file = event.target.files[0];
        if (!file) return;

        setTxStatus("Processing cryptographic payload...");
        setFileHash(null);
        setAuditData(null);
        
        try {
            const computedHash = await generateSHA256(file);
            setFileHash(computedHash);

            const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
            const signer = await provider.getSigner();
            const contract = new ethers.Contract(CONTRACT_ADDRESS, contractABI, signer);

            setTxStatus("Transmitting to blockchain...");

            const metadata = `Anchored via Plexus Core: ${file.name}`;
            const tx = await contract.registerDocument(computedHash, metadata);
            await tx.wait();

            setTxStatus("Payload successfully anchored.");
        } catch (error) {
            const errorDetails = error.reason || error.message || JSON.stringify(error);
            
            if (errorDetails.includes("Document already registered") || errorDetails.includes("revert") || error.code === "CALL_EXCEPTION") {
                setTxStatus("Error: Hash collision. Payload already exists.");
            } else {
                setTxStatus("System Fault: Unable to process the transaction. Please try again.");
            }
        }
    };

    const handleAudit = async (event) => {
        const file = event.target.files[0];
        if (!file) return;

        setTxStatus("Verifying cryptographic signature...");
        setFileHash(null);
        setAuditData(null);

        try {
            const computedHash = await generateSHA256(file);
            setFileHash(computedHash);

            const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
            const contract = new ethers.Contract(CONTRACT_ADDRESS, contractABI, provider);

            const [timestamp, issuer, metadata] = await contract.verifyDocument(computedHash);
            
            const date = new Date(Number(timestamp) * 1000).toLocaleString();
            setAuditData({ date, issuer, metadata });
            setTxStatus("Payload integrity verified.");
        } catch (error) {
            setTxStatus("Error: Payload not found or corrupted.");
        }
    };

    const exportCertificate = () => {
        if (!auditData || !fileHash) return;

        const htmlContent = `
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Cryptographic Anchor Certificate</title>
            <style>
                body { font-family: "Courier New", monospace; background-color: #050505; color: #00FF41; padding: 40px; display: flex; justify-content: center; }
                .container { border: 2px solid #00FF41; padding: 40px; border-radius: 8px; max-width: 700px; width: 100%; box-shadow: 0 0 20px rgba(0, 255, 65, 0.2); background-color: #0a0a0a; }
                h1 { text-align: center; border-bottom: 1px solid rgba(0, 255, 65, 0.3); padding-bottom: 20px; text-transform: uppercase; letter-spacing: 2px; }
                .data-row { margin-bottom: 20px; line-height: 1.5; }
                .label { font-weight: bold; color: #94a3b8; display: block; margin-bottom: 5px; }
                .value { word-break: break-all; font-size: 0.95rem; }
                .footer { text-align: center; margin-top: 50px; font-size: 0.8rem; color: #64748b; border-top: 1px dashed #333; padding-top: 20px; }
            </style>
        </head>
        <body>
            <div class="container">
                <h1>Cryptographic Anchor Certificate</h1>
                <div class="data-row">
                    <span class="label">METADATA</span>
                    <span class="value">${auditData.metadata}</span>
                </div>
                <div class="data-row">
                    <span class="label">TIMESTAMP</span>
                    <span class="value">${auditData.date}</span>
                </div>
                <div class="data-row">
                    <span class="label">CRYPTOGRAPHIC HASH</span>
                    <span class="value">${fileHash}</span>
                </div>
                <div class="data-row">
                    <span class="label">ISSUER WALLET</span>
                    <span class="value">${auditData.issuer}</span>
                </div>
                <div class="footer">
                    Generated by Plexus - Immutable Ledger
                </div>
            </div>
        </body>
        </html>
        `;

        const blob = new Blob([htmlContent], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        
        link.href = url;
        link.download = `Certificate_${fileHash.substring(0, 8)}.html`;
        document.body.appendChild(link);
        link.click();
        
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    return (
        <>
            <CyberGridBackground />

            <div style={{
                position: 'absolute', top: '50%', left: '50%',
                transform: 'translate(-50%, -50%)', width: '500px', zIndex: 10
            }}>
                <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                    style={{ 
                        padding: '40px 30px', 
                        backgroundColor: 'rgba(5, 5, 5, 0.65)',
                        backdropFilter: 'blur(10px)',
                        border: '1px solid rgba(0, 255, 65, 0.4)',
                        boxShadow: '0 0 20px rgba(0, 255, 65, 0.1)',
                        borderRadius: '4px'
                    }}
                >
                    <h1 style={{ fontSize: '2.5rem', color: '#00FF41', margin: '0 0 20px 0', textShadow: '0 0 10px rgba(0,255,65,0.5)', textAlign: 'center' }}>
                        PLEXUS
                    </h1>

                    <div style={{ display: 'flex', marginBottom: '30px', borderBottom: '1px solid rgba(0,255,65,0.2)' }}>
                        <button 
                            onClick={() => { setActiveTab('anchor'); setTxStatus(""); setFileHash(null); setAuditData(null); }}
                            style={{
                                flex: 1, padding: '10px', backgroundColor: 'transparent', cursor: 'pointer',
                                color: activeTab === 'anchor' ? '#00FF41' : '#94a3b8',
                                border: 'none', borderBottom: activeTab === 'anchor' ? '2px solid #00FF41' : 'none',
                                fontFamily: 'monospace', fontSize: '1rem', fontWeight: 'bold'
                            }}
                        >
                            ANCHOR
                        </button>
                        <button 
                            onClick={() => { setActiveTab('audit'); setTxStatus(""); setFileHash(null); setAuditData(null); }}
                            style={{
                                flex: 1, padding: '10px', backgroundColor: 'transparent', cursor: 'pointer',
                                color: activeTab === 'audit' ? '#00FF41' : '#94a3b8',
                                border: 'none', borderBottom: activeTab === 'audit' ? '2px solid #00FF41' : 'none',
                                fontFamily: 'monospace', fontSize: '1rem', fontWeight: 'bold'
                            }}
                        >
                            AUDIT
                        </button>
                    </div>

                    <AnimatePresence mode="wait">
                        <motion.div 
                            key={activeTab}
                            initial={{ opacity: 0, x: activeTab === 'anchor' ? -20 : 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: activeTab === 'anchor' ? 20 : -20 }}
                            transition={{ duration: 0.3 }}
                            style={{ textAlign: 'center' }}
                        >
                            <p style={{ marginBottom: '30px', color: '#94a3b8', fontFamily: 'monospace' }}>
                                {activeTab === 'anchor' 
                                    ? "Initiate document anchor sequence via the monolith core." 
                                    : "Verify file integrity against the immutable ledger."}
                            </p>

                            <input
                                type="file"
                                id="payload-upload"
                                style={{ display: 'none' }}
                                onChange={activeTab === 'anchor' ? handleAnchor : handleAudit}
                            />

                            <motion.button 
                                whileHover={{ scale: 1.05, backgroundColor: 'rgba(0, 255, 65, 0.2)' }}
                                whileTap={{ scale: 0.95 }}
                                onClick={() => document.getElementById('payload-upload').click()}
                                style={{
                                    backgroundColor: 'rgba(0, 255, 65, 0.05)',
                                    color: '#00FF41',
                                    border: '1px solid #00FF41',
                                    padding: '12px 24px',
                                    cursor: 'pointer',
                                    fontFamily: 'monospace',
                                    fontWeight: 'bold',
                                    letterSpacing: '2px',
                                    textTransform: 'uppercase',
                                    boxShadow: '0 0 10px rgba(0,255,65,0.2)'
                                }}
                            >
                                {activeTab === 'anchor' ? 'Transmit Payload' : 'Audit Payload'}
                            </motion.button>
                        </motion.div>
                    </AnimatePresence>

                    <div style={{ textAlign: 'center' }}>
                        {txStatus && (
                            <p style={{ marginTop: '20px', color: txStatus.includes("Error") ? '#ff4444' : '#00FF41', fontFamily: 'monospace' }}>
                                {txStatus}
                            </p>
                        )}

                        {fileHash && !auditData && (
                            <div style={{ marginTop: '20px', padding: '15px', backgroundColor: 'rgba(0,0,0,0.5)', border: '1px solid rgba(0, 255, 65, 0.3)' }}>
                                <p style={{ fontSize: '0.8rem', wordBreak: 'break-all', margin: 0, color: '#00FF41', fontFamily: 'monospace' }}>
                                    HASH: {fileHash}
                                </p>
                            </div>
                        )}

                        {auditData && (
                            <motion.div 
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                style={{ marginTop: '20px', padding: '15px', backgroundColor: 'rgba(0, 255, 65, 0.05)', border: '1px solid #00FF41', textAlign: 'left' }}
                            >
                                <p style={{ margin: '0 0 10px 0', color: '#00FF41', fontFamily: 'monospace', fontSize: '0.85rem' }}><strong>METADATA:</strong> {auditData.metadata}</p>
                                <p style={{ margin: '0 0 10px 0', color: '#00FF41', fontFamily: 'monospace', fontSize: '0.85rem' }}><strong>TIMESTAMP:</strong> {auditData.date}</p>
                                <p style={{ margin: '0 0 10px 0', color: '#00FF41', fontFamily: 'monospace', fontSize: '0.85rem', wordBreak: 'break-all' }}><strong>ISSUER:</strong> {auditData.issuer}</p>
                                <p style={{ margin: '0 0 20px 0', color: '#94a3b8', fontFamily: 'monospace', fontSize: '0.7rem', wordBreak: 'break-all' }}>HASH: {fileHash}</p>
                                
                                <div style={{ textAlign: 'center' }}>
                                    <motion.button 
                                        whileHover={{ scale: 1.05, backgroundColor: 'rgba(0, 255, 65, 0.2)' }}
                                        whileTap={{ scale: 0.95 }}
                                        onClick={exportCertificate}
                                        style={{
                                            backgroundColor: 'transparent',
                                            color: '#00FF41',
                                            border: '1px solid #00FF41',
                                            padding: '8px 16px',
                                            cursor: 'pointer',
                                            fontFamily: 'monospace',
                                            fontWeight: 'bold',
                                            letterSpacing: '1px',
                                            textTransform: 'uppercase',
                                            fontSize: '0.8rem'
                                        }}
                                    >
                                        Export Certificate
                                    </motion.button>
                                </div>
                            </motion.div>
                        )}
                    </div>

                </motion.div>
            </div>
        </>
    );
}