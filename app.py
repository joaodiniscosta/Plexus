import streamlit as st
import hashlib
import json
from web3 import Web3
from datetime import datetime

# Streamlit page configuration - changed to 'wide' for side-by-side layout
st.set_page_config(page_title="Plexus", page_icon="🔐", layout="wide")

def inject_css():
    st.markdown("""
    <style>
    /* Header Animation Keyframes */
    @keyframes glowFadeIn {
        0% { opacity: 0; text-shadow: 0px 0px 0px rgba(0,255,65,0); transform: translateY(-10px); }
        50% { text-shadow: 0px 0px 20px rgba(0,255,65,0.8); }
        100% { opacity: 1; text-shadow: 0px 0px 10px rgba(0,255,65,0.3); transform: translateY(0); }
    }
    
    .animated-title {
        animation: glowFadeIn 5s ease-out forwards;
        color: #00FF41 !important;
        letter-spacing: 4px;
        font-size: 5rem;
        font-weight: 900;
        text-align: center;
        margin-bottom: 10px;
    }

    h1, h2, h3 {
        color: #00FF41 !important;
        text-shadow: none;
        letter-spacing: 1px;
        font-weight: 600;
    }

    p {
        color: #94a3b8 !important;
    }
    
    hr {
        border-top: 1px solid rgba(0, 255, 65, 0.2);
        margin-top: 5px;
        margin-bottom: 30px;
    }
    
    .stButton>button {
        background-color: rgba(0, 255, 65, 0.05);
        color: #00FF41;
        border: 1px solid #00FF41;
        border-radius: 4px;
        padding: 0.5rem 1rem;
        transition: all 0.3s ease-in-out;
        box-shadow: 0px 0px 8px rgba(0, 255, 65, 0.2);
        text-transform: uppercase;
        letter-spacing: 1px;
        font-weight: bold;
        width: 100%;
    }
    
    .stButton>button:hover {
        background-color: #00FF41;
        color: #0a0e17;
        box-shadow: 0px 0px 20px rgba(0, 255, 65, 0.6);
        border: 1px solid #00FF41;
    }
    
    .stTextInput>div>div>input, .stFileUploader {
        background-color: #111827;
        color: #e2e8f0;
        border: 1px solid #1f2937;
        border-radius: 4px;
    }
    
    .stTextInput>div>div>input:focus {
        border-color: #00FF41;
        box-shadow: 0 0 0 1px rgba(0, 255, 65, 0.5);
    }
    </style>
    """, unsafe_allow_html=True)

inject_css()

# Connect to local blockchain and load contract
@st.cache_resource
def init_web3():
    w3 = Web3(Web3.HTTPProvider("http://blockchain:8545"))
    w3.eth.default_account = w3.eth.accounts[0]
    
    with open("plexus_address.txt", "r") as f:
        address = f.read().strip()
        
    with open("plexus_abi.json", "r") as f:
        abi = json.load(f)
        
    contract = w3.eth.contract(address=address, abi=abi)
    return w3, contract

w3, contract = init_web3()

# Helper function to generate file hash
def get_file_hash(file_bytes):
    file_hash = hashlib.sha256(file_bytes).hexdigest()
    return file_hash, bytes.fromhex(file_hash)

# Animated Header
st.markdown('<div class="animated-title">PLEXUS</div>', unsafe_allow_html=True, text_alignment="center")
st.markdown("<hr>", unsafe_allow_html=True)

# UI Side-by-Side Layout
col1, col2 = st.columns(2, gap="large")

# --- COLUMN 1: Anchor Document ---
with col1:
    st.header("Anchor Document")
    st.markdown("Register a unique cryptographic signature on the blockchain.")
    
    uploaded_anchor_file = st.file_uploader("Select file to anchor", key="anchor")
    metadata_input = st.text_input("Document Metadata (e.g., 'Q3 Financial Report')")
    
    if st.button("Anchor Document", type="primary"):
        if uploaded_anchor_file and metadata_input:
            file_bytes = uploaded_anchor_file.getvalue()
            hex_hash, bytes32_hash = get_file_hash(file_bytes)
            
            try:
                # Send registration transaction
                tx_hash = contract.functions.registerDocument(bytes32_hash, metadata_input).transact()
                tx_receipt = w3.eth.wait_for_transaction_receipt(tx_hash)
                
                # Simple Success Feedback
                st.success("✅ Document successfully anchored.")
                
                # Hidden Details
                with st.expander("View Transaction Details"):
                    st.info(f"Transaction Hash: {tx_receipt.transactionHash.hex()}")
                    st.code(f"Document Hash: 0x{hex_hash}", language="text")
            except Exception as e:
                if "Document already registered" in str(e):
                    st.error("❌ Alert: Document already registered.")
                else:
                    st.error(f"Transaction failed: {e}")
        else:
            st.warning("Please upload a file and provide metadata.")

# --- COLUMN 2: Audit Document ---
with col2:
    st.header("Audit Document")
    st.markdown("Verify integrity and retrieve immutable registration data.")
    
    uploaded_audit_file = st.file_uploader("Select file to audit", key="audit")

    st.markdown("<div style='height: 73px;'></div>", unsafe_allow_html=True)
 
    if st.button("Verify Integrity"):
        if uploaded_audit_file:
            file_bytes = uploaded_audit_file.getvalue()
            hex_hash, bytes32_hash = get_file_hash(file_bytes)
            
            try:
                # Call contract to retrieve audit data
                timestamp, issuer, metadata = contract.functions.verifyDocument(bytes32_hash).call()
                date_time = datetime.fromtimestamp(timestamp).strftime('%Y-%m-%d %H:%M:%S')
                
                # Simple Success Feedback
                st.success("✅ File is intact and verified.")
                
                # Hidden Details
                with st.expander("View Detailed Audit Record"):
                    st.write(f"**Original Metadata:** {metadata}")
                    st.write(f"**Anchored On:** {date_time}")
                    st.write(f"**Issuer Wallet:** {issuer}")
                    st.code(f"Verified Hash: 0x{hex_hash}", language="text")
                    
                    # HTML template for the visual certificate
                    certificate_html = f"""
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <title>Plexus Audit Certificate</title>
                    </head>
                    <body style="font-family: Arial, sans-serif; padding: 40px; border: 4px solid #1e3a8a; max-width: 700px; margin: 40px auto; border-radius: 10px;">
                        <h1 style="text-align: center; color: #1e3a8a; margin-bottom: 5px;">Plexus Audit Certificate</h1>
                        <p style="text-align: center; color: #666; margin-top: 0;">Cryptographic Proof of Integrity</p>
                        <hr style="border: 1px solid #eee; margin: 30px 0;">
                        
                        <h3 style="color: #333;">Document Details</h3>
                        <p><strong>Metadata:</strong> {metadata}</p>
                        <p><strong>Anchored On:</strong> {date_time}</p>
                        <p><strong>Issuer Wallet:</strong> {issuer}</p>
                        
                        <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin-top: 20px;">
                            <p style="margin: 0; word-break: break-all; color: #d9534f;">
                                <strong>SHA-256 Hash:</strong><br>
                                0x{hex_hash}
                            </p>
                        </div>
                        
                        <hr style="border: 1px solid #eee; margin: 30px 0;">
                        <p style="text-align: center; font-size: 12px; color: #999;">
                            This document was verified against an immutable ledger.<br>
                            Powered by Web3 & Ethereum Smart Contracts.
                        </p>
                    </body>
                    </html>
                    """
                    
                    # Export button
                    st.download_button(
                        label="Download Visual Certificate",
                        data=certificate_html,
                        file_name=f"plexus_certificate_{hex_hash[:8]}.html",
                        mime="text/html",
                        type="primary"
                    )
                    
            except Exception as e:
                if "Document not found" in str(e):
                    st.error("❌ Alert: Document not found or modified.")
                else:
                    st.error(f"Verification process failed: {e}")
        else:
            st.warning("Please upload a file to audit.")