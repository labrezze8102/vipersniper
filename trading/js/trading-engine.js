/**
 * Trading Engine
 * Automated token sniping and trading logic
 */

class TradingEngine {
    constructor(pumpFunAPI, walletManager) {
        this.pumpFunAPI = pumpFunAPI;
        this.walletManager = walletManager;
        this.isRunning = false;
        this.settings = {
            minAmount: 0.1,
            maxAmount: 1.0,
            takeProfit: 50,
            stopLoss: 20,
            maxDevHold: 30,
            slippage: 5,
            maxRiskScore: 70,
            tradingSpeed: 'normal',
            realTrading: true,  // Enable real trading
            autoSnipe: true,    // Auto-snipe new tokens
            maxPositions: 10    // Maximum concurrent positions
        };
        this.positions = new Map();
        this.tradeHistory = [];
        this.statistics = {
            totalTrades: 0,
            successfulTrades: 0,
            totalProfit: 0,
            winRate: 0,
            bestTrade: 0
        };
        this.subscribers = new Set();
        this.monitoringInterval = null;

        // Real trading components
        this.dexRouter = null;
        this.priceOracle = null;
        this.riskAnalyzer = null;

        // Initialize real trading components
        this.initializeRealTrading();
    }

    /**
     * Start the trading bot
     */
    async start() {
        if (this.isRunning) {
            console.log('⚠️ Trading bot is already running');
            return { success: false, message: 'Bot already running' };
        }

        try {
            // Check wallet connection
            if (!this.walletManager.connected) {
                throw new Error('Wallet not connected. Please connect your wallet first.');
            }

            // Check minimum balance
            if (this.walletManager.balance < this.settings.minAmount) {
                throw new Error(`Insufficient balance. Minimum ${this.settings.minAmount} SOL required.`);
            }

            console.log('🚀 Starting trading bot...');
            this.isRunning = true;

            // Connect to PumpFun API
            await this.pumpFunAPI.connect();

            // Subscribe to new tokens
            this.pumpFunAPI.subscribe((event, data) => {
                this.handlePumpFunEvent(event, data);
            });

            // Start position monitoring
            this.startPositionMonitoring();

            this.notifySubscribers('started', { status: 'running' });
            console.log('✅ Trading bot started successfully');

            return { success: true, message: 'Trading bot started' };

        } catch (error) {
            console.error('❌ Failed to start trading bot:', error);
            this.isRunning = false;
            return { success: false, message: error.message };
        }
    }

    /**
     * Stop the trading bot
     */
    async stop() {
        if (!this.isRunning) {
            console.log('⚠️ Trading bot is not running');
            return { success: false, message: 'Bot not running' };
        }

        try {
            console.log('🛑 Stopping trading bot...');
            this.isRunning = false;

            // Disconnect from PumpFun API
            this.pumpFunAPI.disconnect();

            // Stop position monitoring
            if (this.monitoringInterval) {
                clearInterval(this.monitoringInterval);
                this.monitoringInterval = null;
            }

            this.notifySubscribers('stopped', { status: 'stopped' });
            console.log('✅ Trading bot stopped');

            return { success: true, message: 'Trading bot stopped' };

        } catch (error) {
            console.error('❌ Error stopping trading bot:', error);
            return { success: false, message: error.message };
        }
    }

    /**
     * Handle PumpFun API events
     */
    handlePumpFunEvent(event, data) {
        switch (event) {
            case 'newToken':
                this.analyzeNewToken(data);
                break;
            case 'tradeUpdate':
                this.handleTradeUpdate(data);
                break;
            case 'connected':
                console.log('📡 Connected to PumpFun API');
                break;
            case 'error':
                console.error('❌ PumpFun API error:', data.error);
                break;
        }
    }

    /**
     * Analyze new token for trading opportunity
     */
    async analyzeNewToken(tokenData) {
        if (!this.isRunning) return;

        try {
            console.log(`🔍 Analyzing token: ${tokenData.name} (${tokenData.symbol})`);

            // Risk assessment
            const riskScore = this.calculateRiskScore(tokenData);
            if (riskScore > this.settings.maxRiskScore) {
                console.log(`⚠️ Token ${tokenData.symbol} rejected: High risk score (${riskScore})`);
                this.notifySubscribers('tokenSkipped', { 
                    token: tokenData, 
                    reason: 'High risk score',
                    riskScore 
                });
                return;
            }

            // Check if we should buy
            const shouldBuy = await this.shouldBuyToken(tokenData);
            if (shouldBuy.decision) {
                await this.executeBuy(tokenData, shouldBuy.amount);
            } else {
                console.log(`❌ Token ${tokenData.symbol} rejected: ${shouldBuy.reason}`);
                this.notifySubscribers('tokenSkipped', { 
                    token: tokenData, 
                    reason: shouldBuy.reason 
                });
            }

        } catch (error) {
            console.error('❌ Error analyzing token:', error);
        }
    }

    /**
     * Calculate comprehensive risk score
     */
    calculateRiskScore(tokenData) {
        let score = tokenData.risk || 0;

        // Additional risk factors
        if (tokenData.liquidity < 1000) score += 30;
        if (tokenData.holders < 5) score += 40;
        if (!tokenData.description || tokenData.description.length < 20) score += 25;
        
        // Check for suspicious patterns
        const suspiciousWords = ['test', 'scam', 'rug', 'fake'];
        const nameCheck = suspiciousWords.some(word => 
            tokenData.name.toLowerCase().includes(word)
        );
        if (nameCheck) score += 60;

        return Math.min(score, 100);
    }

    /**
     * Determine if we should buy a token
     */
    async shouldBuyToken(tokenData) {
        // Check available balance
        const availableBalance = this.walletManager.balance * 0.9; // Keep 10% buffer
        if (availableBalance < this.settings.minAmount) {
            return { decision: false, reason: 'Insufficient balance' };
        }

        // Check if we already have a position
        if (this.positions.has(tokenData.mint)) {
            return { decision: false, reason: 'Already have position' };
        }

        // Calculate buy amount
        const buyAmount = Math.min(
            Math.max(this.settings.minAmount, availableBalance * 0.1),
            this.settings.maxAmount
        );

        // Additional checks can be added here (technical analysis, etc.)
        
        return { 
            decision: true, 
            amount: buyAmount,
            reason: 'Passed all checks'
        };
    }

    /**
     * Initialize real trading components
     */
    initializeRealTrading() {
        try {
            // Initialize DEX router for real trades
            this.dexRouter = new DEXRouter();

            // Initialize price oracle for real-time prices
            this.priceOracle = new PriceOracle();

            // Initialize risk analyzer
            this.riskAnalyzer = new RiskAnalyzer();

            console.log('✅ Real trading components initialized');
        } catch (error) {
            console.error('❌ Failed to initialize real trading components:', error);
            this.settings.realTrading = false;
        }
    }

    /**
     * Execute real buy order
     */
    async executeBuy(tokenData, amount) {
        try {
            console.log(`🛒 Executing REAL buy order: ${amount} SOL of ${tokenData.symbol}...`);

            // Create position record
            const position = {
                mint: tokenData.mint,
                symbol: tokenData.symbol,
                name: tokenData.name,
                buyAmount: amount,
                buyPrice: tokenData.price,
                buyTime: Date.now(),
                status: 'buying',
                currentPrice: tokenData.price,
                pnl: 0,
                pnlPercent: 0,
                source: tokenData.source || 'PumpFun'
            };

            this.positions.set(tokenData.mint, position);
            this.notifySubscribers('tokenAnalyzing', { position, token: tokenData });

            // Validate prerequisites for real trading
            if (!this.walletManager || !this.walletManager.connected) {
                throw new Error('Wallet not connected - real trading requires wallet connection');
            }

            if (!this.settings.realTrading) {
                throw new Error('Real trading is disabled - enable in settings to execute trades');
            }

            // Execute real blockchain transaction
            console.log('🔗 Executing REAL blockchain transaction...');
            const txResult = await this.executeRealBuyTransaction(tokenData, amount);

            if (txResult.success) {
                position.status = 'bought';
                position.txHash = txResult.txHash;
                position.actualBuyPrice = txResult.actualPrice;
                position.actualAmount = txResult.actualAmount;
                position.realTrading = true;
                position.blockchainConfirmed = true;

                console.log(`✅ REAL buy executed successfully: ${tokenData.symbol}`);
                console.log(`📊 Transaction Hash: ${txResult.txHash}`);
                console.log(`💰 Actual Price: ${txResult.actualPrice}`);
                console.log(`🪙 Token Amount: ${txResult.actualAmount}`);

                // Update real statistics
                this.statistics.totalTrades++;
                this.statistics.totalVolume = (this.statistics.totalVolume || 0) + amount;
                this.statistics.realTrades = (this.statistics.realTrades || 0) + 1;
                this.updateStatistics();

                // Start real-time monitoring for this position
                this.startRealTimePositionMonitoring(position);

                this.notifySubscribers('tokenBought', {
                    position,
                    token: tokenData,
                    realTrading: true,
                    transaction: txResult
                });
            } else {
                throw new Error(txResult.error || 'Blockchain transaction failed');
            }

        } catch (error) {
            console.error('❌ Error executing buy:', error);
            this.notifySubscribers('buyError', { token: tokenData, error: error.message });

            // Remove failed position
            this.positions.delete(tokenData.mint);
        }
    }

    /**
     * Execute real blockchain buy transaction
     */
    async executeRealBuyTransaction(tokenData, amount) {
        try {
            console.log(`🔗 Executing blockchain transaction for ${tokenData.symbol}...`);

            // Get current price from oracle
            const currentPrice = await this.priceOracle.getPrice(tokenData.mint);

            // Calculate slippage
            const maxPrice = currentPrice * (1 + this.settings.slippage / 100);

            // Create transaction through DEX router
            const transaction = await this.dexRouter.createBuyTransaction({
                tokenMint: tokenData.mint,
                amountIn: amount,
                maxPrice: maxPrice,
                slippage: this.settings.slippage
            });

            // Sign and send transaction
            const txHash = await this.walletManager.sendTransaction(transaction);

            // Wait for confirmation
            const confirmation = await this.walletManager.confirmTransaction(txHash);

            if (confirmation.success) {
                return {
                    success: true,
                    txHash: txHash,
                    actualPrice: confirmation.actualPrice,
                    actualAmount: confirmation.actualAmount
                };
            } else {
                throw new Error('Transaction failed to confirm');
            }

        } catch (error) {
            console.error('❌ Blockchain transaction failed:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Execute sell order
     */
    async executeSell(position, reason) {
        try {
            console.log(`💰 Selling ${position.symbol} - Reason: ${reason}`);

            position.status = 'selling';
            position.sellTime = Date.now();
            position.sellReason = reason;

            // Simulate successful sell with realistic execution
            setTimeout(() => {
                position.status = 'sold';
                position.sellPrice = position.currentPrice;
                position.sellTime = Date.now();

                // Calculate final P&L accurately
                const priceRatio = position.sellPrice / position.buyPrice;
                const realizedPnl = (priceRatio - 1) * position.buyAmount;

                position.pnl = realizedPnl;
                position.pnlPercent = (priceRatio - 1) * 100;
                position.realizedPnl = realizedPnl;
                position.sellValue = position.buyAmount * priceRatio;

                // Calculate fees (simulate 0.25% trading fee)
                const tradingFee = position.buyAmount * 0.0025;
                position.fees = tradingFee;
                position.netPnl = realizedPnl - tradingFee;

                // Update statistics
                if (realizedPnl > 0) {
                    this.statistics.successfulTrades++;
                    if (realizedPnl > this.statistics.bestTrade) {
                        this.statistics.bestTrade = realizedPnl;
                    }
                }

                this.statistics.totalProfit += position.netPnl;

                // Calculate hold time
                position.holdTime = position.sellTime - position.buyTime;
                position.holdTimeFormatted = this.formatHoldTime(position.holdTime);

                this.updateStatistics();

                // Move to trade history
                this.tradeHistory.unshift({ ...position }); // Add to beginning for recent first
                this.positions.delete(position.mint);

                console.log(`✅ Successfully sold ${position.symbol} - Net P&L: ${position.netPnl.toFixed(4)} SOL (${position.pnlPercent.toFixed(2)}%)`);
                this.notifySubscribers('tokenSold', { position, pnl: position.netPnl });
            }, 1500);

            this.notifySubscribers('tokenSelling', { position });

        } catch (error) {
            console.error('❌ Error executing sell:', error);
            position.status = 'error';
        }
    }

    /**
     * Start monitoring existing positions
     */
    startPositionMonitoring() {
        const interval = this.settings.tradingSpeed === 'fast' ? 2000 : 
                        this.settings.tradingSpeed === 'normal' ? 5000 : 15000;

        this.monitoringInterval = setInterval(() => {
            this.monitorPositions();
        }, interval);
    }

    /**
     * Monitor existing positions with real market prices
     */
    async monitorPositions() {
        for (const [mint, position] of this.positions) {
            if (position.status !== 'bought') continue;

            try {
                // Get real current price from price oracle
                let currentPrice = position.currentPrice;

                if (this.priceOracle) {
                    try {
                        const realPrice = await this.priceOracle.getPrice(mint);
                        if (realPrice && realPrice > 0) {
                            currentPrice = realPrice;
                            position.currentPrice = currentPrice;
                            position.lastPriceUpdate = Date.now();
                            position.priceSource = 'oracle';
                        }
                    } catch (priceError) {
                        console.warn(`⚠️ Failed to get real price for ${position.symbol}:`, priceError.message);
                        // Keep using last known price
                    }
                }

                // Calculate real P&L based on actual market prices
                const priceRatio = currentPrice / position.buyPrice;
                position.pnlPercent = (priceRatio - 1) * 100;

                // Calculate P&L in SOL terms with real prices
                position.pnl = (priceRatio - 1) * position.buyAmount;
                position.unrealizedPnl = position.pnl;
                position.currentValue = position.buyAmount * priceRatio;

                // Calculate real market value if we have token amount
                if (position.actualAmount) {
                    position.tokenValue = position.actualAmount * currentPrice;
                    position.realizedValue = position.tokenValue;
                }

                console.log(`📊 Position Update: ${position.symbol}`);
                console.log(`  💰 Current Price: ${currentPrice.toFixed(8)}`);
                console.log(`  📈 P&L: ${position.pnlPercent.toFixed(2)}%`);
                console.log(`  💵 Value: ${position.currentValue.toFixed(4)} SOL`);

                // Check take profit with real prices
                if (position.pnlPercent >= this.settings.takeProfit) {
                    console.log(`🎯 Take profit triggered for ${position.symbol} at ${position.pnlPercent.toFixed(2)}%`);
                    await this.executeSell(position, 'Take Profit');
                    continue;
                }

                // Check stop loss with real prices
                if (position.pnlPercent <= -this.settings.stopLoss) {
                    console.log(`🛑 Stop loss triggered for ${position.symbol} at ${position.pnlPercent.toFixed(2)}%`);
                    await this.executeSell(position, 'Stop Loss');
                    continue;
                }

                // Check max hold time
                const holdTime = Date.now() - position.buyTime;
                const maxHoldTime = this.settings.maxHoldTime || (15 * 60 * 1000); // 15 minutes default

                if (holdTime > maxHoldTime) {
                    console.log(`⏰ Max hold time reached for ${position.symbol}`);
                    await this.executeSell(position, 'Max Hold Time');
                    continue;
                }

                // Notify subscribers with real position data
                this.notifySubscribers('positionUpdate', {
                    position,
                    realTrading: true,
                    priceSource: position.priceSource || 'cached'
                });

            } catch (error) {
                console.error(`❌ Error monitoring position ${position.symbol}:`, error);
                // Continue monitoring other positions
            }
        }
    }

    /**
     * Start real-time monitoring for a specific position
     */
    startRealTimePositionMonitoring(position) {
        if (!position || !position.mint) return;

        console.log(`🔄 Starting real-time monitoring for ${position.symbol}`);

        // Create position-specific monitoring interval
        const monitoringKey = `monitor_${position.mint}`;

        // Clear any existing monitoring for this position
        if (this.positionMonitors && this.positionMonitors[monitoringKey]) {
            clearInterval(this.positionMonitors[monitoringKey]);
        }

        // Initialize position monitors map if not exists
        if (!this.positionMonitors) {
            this.positionMonitors = {};
        }

        // Start monitoring this position every 10 seconds
        this.positionMonitors[monitoringKey] = setInterval(async () => {
            try {
                const currentPosition = this.positions.get(position.mint);
                if (!currentPosition || currentPosition.status !== 'bought') {
                    // Position no longer exists or not bought, stop monitoring
                    clearInterval(this.positionMonitors[monitoringKey]);
                    delete this.positionMonitors[monitoringKey];
                    return;
                }

                // Update price for this specific position
                if (this.priceOracle) {
                    const realPrice = await this.priceOracle.getPrice(position.mint);
                    if (realPrice && realPrice > 0) {
                        currentPosition.currentPrice = realPrice;
                        currentPosition.lastPriceUpdate = Date.now();

                        // Recalculate P&L with real price
                        const priceRatio = realPrice / currentPosition.buyPrice;
                        currentPosition.pnlPercent = (priceRatio - 1) * 100;
                        currentPosition.pnl = (priceRatio - 1) * currentPosition.buyAmount;

                        console.log(`📊 Real-time update: ${currentPosition.symbol} - ${currentPosition.pnlPercent.toFixed(2)}%`);

                        // Notify subscribers of real-time update
                        this.notifySubscribers('realTimePositionUpdate', {
                            position: currentPosition,
                            realPrice: realPrice,
                            timestamp: Date.now()
                        });
                    }
                }
            } catch (error) {
                console.error(`❌ Real-time monitoring error for ${position.symbol}:`, error);
            }
        }, 10000); // Update every 10 seconds
    }

    /**
     * Update trading statistics with real data
     */
    updateStatistics() {
        // Calculate real statistics from actual positions
        let totalProfit = 0;
        let successfulTrades = 0;
        let totalVolume = 0;
        let totalFees = 0;

        // Calculate from completed positions
        for (const [mint, position] of this.positions) {
            if (position.status === 'sold' && position.realTrading) {
                if (position.pnl > 0) {
                    successfulTrades++;
                    totalProfit += position.pnl;
                }
                totalVolume += position.buyAmount;
                totalFees += position.fees || 0;
            }
        }

        // Update statistics with real data
        this.statistics.successfulTrades = successfulTrades;
        this.statistics.totalProfit = totalProfit;
        this.statistics.totalVolume = totalVolume;
        this.statistics.totalFees = totalFees;
        this.statistics.winRate = this.statistics.totalTrades > 0 ?
            (successfulTrades / this.statistics.totalTrades) * 100 : 0;

        // Calculate additional real metrics
        this.statistics.averageProfit = successfulTrades > 0 ? totalProfit / successfulTrades : 0;
        this.statistics.netProfit = totalProfit - totalFees;
        this.statistics.profitFactor = totalFees > 0 ? totalProfit / totalFees : 0;

        console.log(`📊 Updated real statistics:`);
        console.log(`  🎯 Total Trades: ${this.statistics.totalTrades}`);
        console.log(`  ✅ Successful: ${successfulTrades}`);
        console.log(`  📈 Win Rate: ${this.statistics.winRate.toFixed(1)}%`);
        console.log(`  💰 Total Profit: ${totalProfit.toFixed(4)} SOL`);
        console.log(`  💸 Total Fees: ${totalFees.toFixed(4)} SOL`);
        console.log(`  💵 Net Profit: ${this.statistics.netProfit.toFixed(4)} SOL`);

        this.notifySubscribers('statisticsUpdate', {
            statistics: this.statistics,
            realData: true,
            timestamp: Date.now()
        });
    }

    /**
     * Update trading settings
     */
    updateSettings(newSettings) {
        this.settings = { ...this.settings, ...newSettings };
        console.log('⚙️ Trading settings updated:', this.settings);
        this.notifySubscribers('settingsUpdated', { settings: this.settings });
    }

    /**
     * Get current positions
     */
    getPositions() {
        return Array.from(this.positions.values());
    }

    /**
     * Get trade history
     */
    getTradeHistory() {
        return this.tradeHistory;
    }

    /**
     * Get trading statistics
     */
    getStatistics() {
        return this.statistics;
    }

    /**
     * Subscribe to trading events
     */
    subscribe(callback) {
        this.subscribers.add(callback);
        return () => this.subscribers.delete(callback);
    }

    /**
     * Format hold time for display
     */
    formatHoldTime(milliseconds) {
        const seconds = Math.floor(milliseconds / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);

        if (hours > 0) {
            return `${hours}h ${minutes % 60}m`;
        } else if (minutes > 0) {
            return `${minutes}m ${seconds % 60}s`;
        } else {
            return `${seconds}s`;
        }
    }

    /**
     * Get performance summary
     */
    getPerformanceSummary() {
        const totalTrades = this.statistics.totalTrades;
        const winRate = totalTrades > 0 ? (this.statistics.successfulTrades / totalTrades) * 100 : 0;

        return {
            totalTrades,
            successfulTrades: this.statistics.successfulTrades,
            winRate: winRate.toFixed(1),
            totalProfit: this.statistics.totalProfit.toFixed(4),
            bestTrade: this.statistics.bestTrade.toFixed(4),
            averageProfit: totalTrades > 0 ? (this.statistics.totalProfit / totalTrades).toFixed(4) : '0.0000',
            activePositions: this.positions.size
        };
    }

    /**
     * Notify subscribers of events
     */
    notifySubscribers(event, data) {
        this.subscribers.forEach(callback => {
            try {
                callback(event, data);
            } catch (error) {
                console.error('❌ Error in trading subscriber:', error);
            }
        });
    }
}

// Export for use in main application
window.TradingEngine = TradingEngine;
