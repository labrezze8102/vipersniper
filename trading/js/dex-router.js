/**
 * DEX Router for real token trading
 * Handles Jupiter, Raydium, and other Solana DEX integrations
 */

class DEXRouter {
    constructor() {
        this.jupiterAPI = 'https://quote-api.jup.ag/v6';
        this.raydiumAPI = 'https://api.raydium.io/v2';
        this.connection = null;
        this.initialized = false;
        
        this.initialize();
    }

    /**
     * Initialize DEX router with Solana connection
     */
    async initialize() {
        try {
            // Initialize Solana connection
            this.connection = new solanaWeb3.Connection(
                'https://api.mainnet-beta.solana.com',
                'confirmed'
            );
            
            this.initialized = true;
            console.log('✅ DEX Router initialized');
        } catch (error) {
            console.error('❌ DEX Router initialization failed:', error);
        }
    }

    /**
     * Create buy transaction for token
     */
    async createBuyTransaction(params) {
        try {
            const { tokenMint, amountIn, maxPrice, slippage } = params;
            
            console.log(`🔄 Creating buy transaction for ${tokenMint}...`);
            
            // Get quote from Jupiter
            const quote = await this.getJupiterQuote({
                inputMint: 'So11111111111111111111111111111111111111112', // SOL
                outputMint: tokenMint,
                amount: amountIn * 1e9, // Convert to lamports
                slippageBps: slippage * 100
            });

            if (!quote) {
                throw new Error('Failed to get price quote');
            }

            // Create swap transaction
            const swapTransaction = await this.createJupiterSwap(quote);
            
            return swapTransaction;
            
        } catch (error) {
            console.error('❌ Error creating buy transaction:', error);
            throw error;
        }
    }

    /**
     * Get price quote from Jupiter
     */
    async getJupiterQuote(params) {
        try {
            const { inputMint, outputMint, amount, slippageBps } = params;
            
            const url = `${this.jupiterAPI}/quote?` + new URLSearchParams({
                inputMint,
                outputMint,
                amount: amount.toString(),
                slippageBps: slippageBps.toString()
            });

            const response = await fetch(url);
            
            if (!response.ok) {
                throw new Error(`Jupiter API error: ${response.status}`);
            }

            const quote = await response.json();
            console.log('📊 Jupiter quote received:', quote);
            
            return quote;
            
        } catch (error) {
            console.error('❌ Jupiter quote failed:', error);
            return null;
        }
    }

    /**
     * Create Jupiter swap transaction
     */
    async createJupiterSwap(quote) {
        try {
            const response = await fetch(`${this.jupiterAPI}/swap`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    quoteResponse: quote,
                    userPublicKey: window.walletManager?.publicKey,
                    wrapAndUnwrapSol: true
                })
            });

            if (!response.ok) {
                throw new Error(`Jupiter swap API error: ${response.status}`);
            }

            const { swapTransaction } = await response.json();
            
            // Deserialize transaction
            const transaction = solanaWeb3.Transaction.from(
                Buffer.from(swapTransaction, 'base64')
            );
            
            console.log('✅ Jupiter swap transaction created');
            return transaction;
            
        } catch (error) {
            console.error('❌ Jupiter swap creation failed:', error);
            throw error;
        }
    }

    /**
     * Create sell transaction for token
     */
    async createSellTransaction(params) {
        try {
            const { tokenMint, amountIn, minPrice, slippage } = params;
            
            console.log(`🔄 Creating sell transaction for ${tokenMint}...`);
            
            // Get quote from Jupiter (reverse direction)
            const quote = await this.getJupiterQuote({
                inputMint: tokenMint,
                outputMint: 'So11111111111111111111111111111111111111112', // SOL
                amount: amountIn,
                slippageBps: slippage * 100
            });

            if (!quote) {
                throw new Error('Failed to get sell quote');
            }

            // Create swap transaction
            const swapTransaction = await this.createJupiterSwap(quote);
            
            return swapTransaction;
            
        } catch (error) {
            console.error('❌ Error creating sell transaction:', error);
            throw error;
        }
    }

    /**
     * Get token balance
     */
    async getTokenBalance(tokenMint, walletAddress) {
        try {
            const tokenAccounts = await this.connection.getTokenAccountsByOwner(
                new solanaWeb3.PublicKey(walletAddress),
                {
                    mint: new solanaWeb3.PublicKey(tokenMint)
                }
            );

            if (tokenAccounts.value.length === 0) {
                return 0;
            }

            const accountInfo = await this.connection.getAccountInfo(
                tokenAccounts.value[0].pubkey
            );

            // Parse token account data
            const tokenAmount = solanaWeb3.AccountLayout.decode(accountInfo.data);
            return Number(tokenAmount.amount);
            
        } catch (error) {
            console.error('❌ Error getting token balance:', error);
            return 0;
        }
    }

    /**
     * Check if token is tradeable
     */
    async isTokenTradeable(tokenMint) {
        try {
            // Try to get a small quote to check if token is tradeable
            const quote = await this.getJupiterQuote({
                inputMint: 'So11111111111111111111111111111111111111112',
                outputMint: tokenMint,
                amount: 1000000, // 0.001 SOL
                slippageBps: 1000 // 10%
            });

            return quote !== null;
            
        } catch (error) {
            console.error('❌ Error checking token tradeability:', error);
            return false;
        }
    }

    /**
     * Get current market price
     */
    async getCurrentPrice(tokenMint) {
        try {
            const quote = await this.getJupiterQuote({
                inputMint: 'So11111111111111111111111111111111111111112',
                outputMint: tokenMint,
                amount: 1e9, // 1 SOL
                slippageBps: 100 // 1%
            });

            if (quote && quote.outAmount) {
                return Number(quote.outAmount) / 1e9;
            }

            return 0;
            
        } catch (error) {
            console.error('❌ Error getting current price:', error);
            return 0;
        }
    }
}

/**
 * Price Oracle for real-time price data
 */
class PriceOracle {
    constructor() {
        this.priceCache = new Map();
        this.updateInterval = null;
        this.dexRouter = null;
    }

    /**
     * Initialize price oracle
     */
    initialize(dexRouter) {
        this.dexRouter = dexRouter;
        
        // Update prices every 10 seconds
        this.updateInterval = setInterval(() => {
            this.updateCachedPrices();
        }, 10000);
        
        console.log('✅ Price Oracle initialized');
    }

    /**
     * Get current price for token
     */
    async getPrice(tokenMint) {
        try {
            // Check cache first
            const cached = this.priceCache.get(tokenMint);
            if (cached && Date.now() - cached.timestamp < 30000) { // 30 seconds
                return cached.price;
            }

            // Fetch fresh price
            const price = await this.dexRouter.getCurrentPrice(tokenMint);
            
            // Cache the price
            this.priceCache.set(tokenMint, {
                price: price,
                timestamp: Date.now()
            });

            return price;
            
        } catch (error) {
            console.error('❌ Error getting price:', error);
            return 0;
        }
    }

    /**
     * Update cached prices
     */
    async updateCachedPrices() {
        for (const [tokenMint, cached] of this.priceCache) {
            if (Date.now() - cached.timestamp > 60000) { // 1 minute old
                try {
                    const newPrice = await this.dexRouter.getCurrentPrice(tokenMint);
                    this.priceCache.set(tokenMint, {
                        price: newPrice,
                        timestamp: Date.now()
                    });
                } catch (error) {
                    console.error(`❌ Error updating price for ${tokenMint}:`, error);
                }
            }
        }
    }

    /**
     * Clear old cache entries
     */
    clearOldCache() {
        const now = Date.now();
        for (const [tokenMint, cached] of this.priceCache) {
            if (now - cached.timestamp > 300000) { // 5 minutes old
                this.priceCache.delete(tokenMint);
            }
        }
    }
}

/**
 * Risk Analyzer for token safety
 */
class RiskAnalyzer {
    constructor() {
        this.riskFactors = {
            lowLiquidity: 30,
            fewHolders: 25,
            newToken: 20,
            suspiciousName: 40,
            noDescription: 15,
            highVolatility: 35
        };
    }

    /**
     * Analyze token risk
     */
    analyzeRisk(tokenData) {
        let riskScore = 0;
        const factors = [];

        // Check liquidity
        if (tokenData.liquidity < 5000) {
            riskScore += this.riskFactors.lowLiquidity;
            factors.push('Low liquidity');
        }

        // Check holder count
        if (tokenData.holders < 10) {
            riskScore += this.riskFactors.fewHolders;
            factors.push('Few holders');
        }

        // Check token age
        const tokenAge = Date.now() - tokenData.createdTimestamp;
        if (tokenAge < 3600000) { // Less than 1 hour
            riskScore += this.riskFactors.newToken;
            factors.push('Very new token');
        }

        // Check for suspicious names
        const suspiciousWords = ['test', 'scam', 'rug', 'fake', 'copy'];
        const nameCheck = suspiciousWords.some(word => 
            tokenData.name.toLowerCase().includes(word)
        );
        if (nameCheck) {
            riskScore += this.riskFactors.suspiciousName;
            factors.push('Suspicious name');
        }

        // Check description
        if (!tokenData.description || tokenData.description.length < 10) {
            riskScore += this.riskFactors.noDescription;
            factors.push('No description');
        }

        return {
            score: Math.min(riskScore, 100),
            factors: factors,
            recommendation: riskScore > 70 ? 'AVOID' : riskScore > 40 ? 'CAUTION' : 'ACCEPTABLE'
        };
    }
}

// Export classes
window.DEXRouter = DEXRouter;
window.PriceOracle = PriceOracle;
window.RiskAnalyzer = RiskAnalyzer;
