/**
 * Solana Wallet Manager
 * Real wallet integration for Phantom, Solflare, and other Solana wallets
 */

class WalletManager {
    constructor() {
        this.wallet = null;
        this.publicKey = null;
        this.connected = false;
        this.balance = 0;
        this.connection = null;
        this.subscribers = new Set();
        this.supportedWallets = ['phantom', 'solflare', 'sollet', 'moonpay'];
        
        // Initialize Solana connection
        this.initializeSolanaConnection();
    }

    /**
     * Initialize connection to Solana network
     */
    initializeSolanaConnection() {
        try {
            // Use mainnet-beta for production, devnet for testing
            const endpoint = 'https://api.mainnet-beta.solana.com';
            this.connection = new solanaWeb3.Connection(endpoint, 'confirmed');
            console.log('✅ Solana connection initialized');
        } catch (error) {
            console.error('❌ Failed to initialize Solana connection:', error);
        }
    }

    /**
     * Connect to Phantom wallet
     */
    async connectPhantom() {
        try {
            console.log('🔌 Connecting to Phantom wallet...');

            // Check if Phantom is installed
            if (!window.solana) {
                return {
                    success: false,
                    error: 'Phantom wallet not detected. Please install Phantom extension from phantom.app',
                    installUrl: 'https://phantom.app/'
                };
            }

            if (!window.solana.isPhantom) {
                return {
                    success: false,
                    error: 'Please use the official Phantom wallet extension.',
                    installUrl: 'https://phantom.app/'
                };
            }

            // Check if already connected
            if (window.solana.isConnected) {
                this.wallet = window.solana;
                this.publicKey = window.solana.publicKey.toString();
                this.connected = true;
                await this.updateBalance();

                console.log('✅ Already connected to Phantom:', this.publicKey);
                this.notifySubscribers('connected', { wallet: 'phantom', publicKey: this.publicKey, balance: this.balance });
                return { success: true, publicKey: this.publicKey, balance: this.balance };
            }

            // Request connection
            const response = await window.solana.connect({ onlyIfTrusted: false });
            this.wallet = window.solana;
            this.publicKey = response.publicKey.toString();
            this.connected = true;

            console.log('✅ Connected to Phantom:', this.publicKey);

            // Set up event listeners
            this.wallet.on('connect', (publicKey) => {
                console.log('🔗 Phantom wallet connected:', publicKey.toString());
                this.publicKey = publicKey.toString();
                this.connected = true;
                this.updateBalance();
                this.notifySubscribers('connected', { wallet: 'phantom', publicKey: this.publicKey });
            });

            this.wallet.on('disconnect', () => {
                console.log('🔌 Phantom wallet disconnected');
                this.handleDisconnect();
            });

            this.wallet.on('accountChanged', (publicKey) => {
                if (publicKey) {
                    console.log('🔄 Phantom account changed:', publicKey.toString());
                    this.publicKey = publicKey.toString();
                    this.updateBalance();
                    this.notifySubscribers('accountChanged', { publicKey: this.publicKey });
                } else {
                    this.handleDisconnect();
                }
            });

            await this.updateBalance();
            this.notifySubscribers('connected', { wallet: 'phantom', publicKey: this.publicKey, balance: this.balance });

            return { success: true, publicKey: this.publicKey, balance: this.balance, wallet: 'phantom' };

        } catch (error) {
            console.error('❌ Phantom connection failed:', error);

            if (error.code === 4001) {
                return { success: false, error: 'Connection rejected by user. Please try again and approve the connection.' };
            } else if (error.code === -32002) {
                return { success: false, error: 'Connection request already pending. Please check your Phantom wallet.' };
            }

            return { success: false, error: error.message || 'Failed to connect to Phantom wallet' };
        }
    }

    /**
     * Connect to Solflare wallet
     */
    async connectSolflare() {
        try {
            console.log('🔌 Connecting to Solflare wallet...');
            
            if (!window.solflare) {
                throw new Error('Solflare wallet not found. Please install Solflare extension.');
            }

            await window.solflare.connect();
            this.wallet = window.solflare;
            this.publicKey = window.solflare.publicKey.toString();
            this.connected = true;

            console.log('✅ Connected to Solflare:', this.publicKey);
            
            await this.updateBalance();
            this.notifySubscribers('connected', { wallet: 'solflare', publicKey: this.publicKey, balance: this.balance });
            
            return { success: true, publicKey: this.publicKey, balance: this.balance };

        } catch (error) {
            console.error('❌ Solflare connection failed:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Connect to Sollet wallet
     */
    async connectSollet() {
        try {
            console.log('🔌 Connecting to Sollet wallet...');
            
            // Sollet typically uses a popup window
            const solletWindow = window.open('https://www.sollet.io', '_blank', 'width=400,height=600');
            
            // This is a simplified implementation - real Sollet integration would use postMessage
            throw new Error('Sollet integration requires additional setup. Please use Phantom or Solflare for now.');

        } catch (error) {
            console.error('❌ Sollet connection failed:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Connect to MoonPay wallet
     */
    async connectMoonPay() {
        try {
            console.log('🔌 Connecting to MoonPay wallet...');

            // Check if MoonPay SDK is available
            if (!window.MoonPaySDK && !window.moonpay) {
                return {
                    success: false,
                    error: 'MoonPay SDK not detected. Please ensure MoonPay integration is properly loaded.',
                    installUrl: 'https://www.moonpay.com/wallet',
                    setupInstructions: 'MoonPay wallet requires SDK integration. Contact support for setup.'
                };
            }

            // Try to connect to MoonPay wallet
            let moonPayWallet = null;

            // Check for different MoonPay integration methods
            if (window.moonpay && window.moonpay.wallet) {
                moonPayWallet = window.moonpay.wallet;
            } else if (window.MoonPaySDK) {
                moonPayWallet = new window.MoonPaySDK({
                    apiKey: process.env.MOONPAY_API_KEY || 'demo_key',
                    environment: 'sandbox' // Use 'production' for live
                });
            }

            if (!moonPayWallet) {
                throw new Error('MoonPay wallet interface not available');
            }

            // Request connection
            const connection = await moonPayWallet.connect({
                blockchain: 'solana',
                network: 'mainnet-beta'
            });

            if (connection && connection.publicKey) {
                this.wallet = moonPayWallet;
                this.publicKey = connection.publicKey.toString();
                this.connected = true;

                console.log('✅ MoonPay wallet connected successfully');
                console.log(`📍 Public Key: ${this.publicKey}`);

                // Update balance
                await this.updateBalance();

                // Notify subscribers
                this.notifySubscribers('walletConnected', {
                    wallet: 'moonpay',
                    publicKey: this.publicKey,
                    balance: this.balance
                });

                return {
                    success: true,
                    publicKey: this.publicKey,
                    balance: this.balance,
                    wallet: 'moonpay'
                };
            } else {
                throw new Error('Failed to establish MoonPay wallet connection');
            }

        } catch (error) {
            console.error('❌ MoonPay connection failed:', error);
            return {
                success: false,
                error: error.message,
                fallbackOptions: [
                    'Try Phantom wallet instead',
                    'Check MoonPay SDK integration',
                    'Verify API key configuration'
                ]
            };
        }
    }

    /**
     * Initialize MoonPay fiat on-ramp
     */
    async initializeMoonPayOnRamp(amount = 100, currency = 'USD') {
        try {
            console.log('💳 Initializing MoonPay fiat on-ramp...');

            if (!window.MoonPaySDK && !window.moonpay) {
                throw new Error('MoonPay SDK not available for on-ramp functionality');
            }

            const moonPayConfig = {
                apiKey: process.env.MOONPAY_API_KEY || 'demo_key',
                environment: 'sandbox', // Use 'production' for live
                variant: 'overlay', // or 'embedded'
                params: {
                    apiKey: process.env.MOONPAY_API_KEY || 'demo_key',
                    currencyCode: 'sol',
                    baseCurrencyCode: currency.toLowerCase(),
                    baseCurrencyAmount: amount,
                    walletAddress: this.publicKey,
                    colorCode: '#10b981',
                    redirectURL: window.location.href
                }
            };

            // Initialize MoonPay widget
            const moonPayWidget = new window.MoonPaySDK(moonPayConfig);
            moonPayWidget.show();

            console.log('✅ MoonPay on-ramp initialized');
            return { success: true, widget: moonPayWidget };

        } catch (error) {
            console.error('❌ MoonPay on-ramp initialization failed:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Update wallet balance
     */
    async updateBalance() {
        if (!this.connected || !this.publicKey || !this.connection) return;

        try {
            const publicKey = new solanaWeb3.PublicKey(this.publicKey);
            const balance = await this.connection.getBalance(publicKey);
            this.balance = balance / solanaWeb3.LAMPORTS_PER_SOL; // Convert lamports to SOL
            
            console.log(`💰 Wallet balance: ${this.balance.toFixed(4)} SOL`);
            this.notifySubscribers('balanceUpdated', { balance: this.balance });
            
            return this.balance;
        } catch (error) {
            console.error('❌ Error updating balance:', error);
            return 0;
        }
    }

    /**
     * Send transaction
     */
    async sendTransaction(transaction) {
        if (!this.connected || !this.wallet) {
            throw new Error('Wallet not connected');
        }

        try {
            console.log('📤 Sending transaction...');
            
            // Get recent blockhash
            const { blockhash } = await this.connection.getRecentBlockhash();
            transaction.recentBlockhash = blockhash;
            transaction.feePayer = new solanaWeb3.PublicKey(this.publicKey);

            // Sign transaction with wallet
            const signedTransaction = await this.wallet.signTransaction(transaction);
            
            // Send transaction
            const signature = await this.connection.sendRawTransaction(signedTransaction.serialize());
            
            console.log('✅ Transaction sent:', signature);
            
            // Confirm transaction
            const confirmation = await this.connection.confirmTransaction(signature);
            
            if (confirmation.value.err) {
                throw new Error('Transaction failed: ' + confirmation.value.err);
            }

            console.log('✅ Transaction confirmed:', signature);
            await this.updateBalance(); // Update balance after transaction
            
            return { success: true, signature };

        } catch (error) {
            console.error('❌ Transaction failed:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Send transaction to blockchain with real execution
     */
    async sendTransaction(transaction) {
        try {
            if (!this.connected || !this.wallet) {
                throw new Error('Wallet not connected');
            }

            console.log('📤 Sending REAL transaction to blockchain...');

            // Get recent blockhash
            const { blockhash } = await this.connection.getRecentBlockhash();
            transaction.recentBlockhash = blockhash;
            transaction.feePayer = new solanaWeb3.PublicKey(this.publicKey);

            // Sign transaction
            const signedTransaction = await this.wallet.signTransaction(transaction);

            // Send transaction with confirmation
            const txHash = await this.connection.sendRawTransaction(
                signedTransaction.serialize(),
                {
                    skipPreflight: false,
                    preflightCommitment: 'confirmed'
                }
            );

            console.log('✅ REAL transaction sent:', txHash);
            console.log('🔗 View on Solscan:', `https://solscan.io/tx/${txHash}`);

            return txHash;

        } catch (error) {
            console.error('❌ Real transaction failed:', error);
            throw error;
        }
    }

    /**
     * Confirm transaction on blockchain
     */
    async confirmTransaction(txHash, commitment = 'confirmed') {
        try {
            console.log('⏳ Confirming transaction:', txHash);

            const confirmation = await this.connection.confirmTransaction(
                txHash,
                commitment
            );

            if (confirmation.value.err) {
                throw new Error('Transaction failed: ' + confirmation.value.err);
            }

            // Get transaction details
            const txDetails = await this.connection.getTransaction(txHash, {
                commitment: 'confirmed'
            });

            console.log('✅ Transaction confirmed:', txHash);

            return {
                success: true,
                txHash: txHash,
                confirmation: confirmation,
                details: txDetails,
                actualPrice: this.extractPriceFromTransaction(txDetails),
                actualAmount: this.extractAmountFromTransaction(txDetails)
            };

        } catch (error) {
            console.error('❌ Transaction confirmation failed:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Extract actual price from transaction details
     */
    extractPriceFromTransaction(txDetails) {
        try {
            // Parse transaction logs to extract actual execution price
            if (txDetails && txDetails.meta && txDetails.meta.logMessages) {
                const logs = txDetails.meta.logMessages;
                for (const log of logs) {
                    if (log.includes('price:')) {
                        const priceMatch = log.match(/price:\s*([\d.]+)/);
                        if (priceMatch) {
                            return parseFloat(priceMatch[1]);
                        }
                    }
                }
            }
            return 0;
        } catch (error) {
            console.error('❌ Error extracting price:', error);
            return 0;
        }
    }

    /**
     * Extract actual amount from transaction details
     */
    extractAmountFromTransaction(txDetails) {
        try {
            // Parse transaction to extract actual token amount received
            if (txDetails && txDetails.meta && txDetails.meta.postTokenBalances) {
                const postBalances = txDetails.meta.postTokenBalances;
                const preBalances = txDetails.meta.preTokenBalances || [];

                // Find the difference in token balances
                for (const postBalance of postBalances) {
                    const preBalance = preBalances.find(
                        pre => pre.accountIndex === postBalance.accountIndex
                    );

                    if (preBalance) {
                        const diff = postBalance.uiTokenAmount.uiAmount -
                                   preBalance.uiTokenAmount.uiAmount;
                        if (diff > 0) {
                            return diff;
                        }
                    }
                }
            }
            return 0;
        } catch (error) {
            console.error('❌ Error extracting amount:', error);
            return 0;
        }
    }

    /**
     * Disconnect wallet
     */
    async disconnect() {
        try {
            if (this.wallet && this.wallet.disconnect) {
                await this.wallet.disconnect();
            }
            this.handleDisconnect();
        } catch (error) {
            console.error('❌ Error disconnecting wallet:', error);
            this.handleDisconnect();
        }
    }

    /**
     * Handle wallet disconnection
     */
    handleDisconnect() {
        this.wallet = null;
        this.publicKey = null;
        this.connected = false;
        this.balance = 0;
        this.notifySubscribers('disconnected', {});
        console.log('🔌 Wallet disconnected');
    }

    /**
     * Subscribe to wallet events
     */
    subscribe(callback) {
        this.subscribers.add(callback);
        return () => this.subscribers.delete(callback);
    }

    /**
     * Notify subscribers of events
     */
    notifySubscribers(event, data) {
        this.subscribers.forEach(callback => {
            try {
                callback(event, data);
            } catch (error) {
                console.error('❌ Error in wallet subscriber:', error);
            }
        });
    }

    /**
     * Get wallet status
     */
    getStatus() {
        return {
            connected: this.connected,
            publicKey: this.publicKey,
            balance: this.balance,
            wallet: this.wallet ? 'connected' : 'disconnected'
        };
    }

    /**
     * Check if specific wallet is available
     */
    isWalletAvailable(walletName) {
        switch (walletName) {
            case 'phantom':
                return window.solana && window.solana.isPhantom;
            case 'solflare':
                return window.solflare;
            case 'sollet':
                return true; // Sollet is web-based
            default:
                return false;
        }
    }
}

// Export for use in main application
window.WalletManager = WalletManager;
