/**
 * PumpFun API Integration
 * Real-time token monitoring and trading functionality
 */

class PumpFunAPI {
    constructor() {
        this.baseURL = 'https://frontend-api.pump.fun';
        this.wsURL = 'wss://pumpportal.fun/api/data';
        this.xtmURL = 'wss://api.xtm.exchange/ws';
        this.socket = null;
        this.xtmSocket = null;
        this.isConnected = false;
        this.tokenCache = new Map();
        this.subscribers = new Set();
        this.retryCount = 0;
        this.maxRetries = 5;
        this.heartbeatInterval = null;
        this.reconnectTimeout = null;

        // Real-time configuration - SIMULATION DISABLED
        this.realTimeMode = true;
        this.simulationMode = false;
        this.simulationInterval = null;
        this.demoTokensDisabled = true;

        // Real API endpoints for pump.fun
        this.endpoints = {
            coins: '/coins',
            coinsLatest: '/coins/latest',
            coinInfo: '/coins/',
            kingOfTheHill: '/coins/king-of-the-hill',
            trending: '/coins/trending',
            trades: '/trades',
            volume: '/volume'
        };
    }

    /**
     * Initialize connection for real-time token monitoring
     */
    async connect() {
        try {
            console.log('🔌 Connecting to live trading APIs...');

            // Connect to PumpFun WebSocket for real-time data
            await this.connectPumpFunWebSocket();

            // Connect to XTM WebSocket for additional data
            await this.connectXTMWebSocket();

            // Start polling for new tokens
            this.startTokenPolling();

            console.log('✅ Connected to live trading APIs');

        } catch (error) {
            console.error('❌ Live API connection failed:', error);
            console.log('🔄 Attempting fallback connections...');
            await this.attemptFallbackConnections();
        }
    }

    /**
     * Connect to PumpFun WebSocket for real-time token data
     */
    async connectPumpFunWebSocket() {
        return new Promise((resolve, reject) => {
            try {
                console.log('🔌 Connecting to PumpFun WebSocket...');
                this.socket = new WebSocket(this.wsURL);

                const connectionTimeout = setTimeout(() => {
                    reject(new Error('PumpFun WebSocket connection timeout'));
                }, 15000);

                this.socket.onopen = () => {
                    clearTimeout(connectionTimeout);
                    console.log('✅ Connected to PumpFun WebSocket');
                    this.isConnected = true;
                    this.retryCount = 0;
                    this.startHeartbeat();
                    this.subscribeToPumpFunTokens();
                    resolve();
                };

                this.socket.onmessage = (event) => {
                    try {
                        const data = JSON.parse(event.data);
                        this.handlePumpFunData(data);
                    } catch (error) {
                        console.error('❌ Error parsing PumpFun data:', error);
                    }
                };

                this.socket.onclose = (event) => {
                    clearTimeout(connectionTimeout);
                    console.log('🔌 PumpFun WebSocket closed:', event.code, event.reason);
                    this.isConnected = false;
                    this.stopHeartbeat();
                    this.handleReconnect();
                };

                this.socket.onerror = (error) => {
                    clearTimeout(connectionTimeout);
                    console.error('❌ PumpFun WebSocket error:', error);
                    reject(error);
                };

            } catch (error) {
                reject(error);
            }
        });
    }

    /**
     * Connect to XTM WebSocket for additional token data
     */
    async connectXTMWebSocket() {
        return new Promise((resolve, reject) => {
            try {
                console.log('🔌 Connecting to XTM WebSocket...');
                this.xtmSocket = new WebSocket(this.xtmURL);

                const connectionTimeout = setTimeout(() => {
                    console.log('⚠️ XTM WebSocket timeout, continuing without XTM');
                    resolve(); // Don't fail if XTM is unavailable
                }, 10000);

                this.xtmSocket.onopen = () => {
                    clearTimeout(connectionTimeout);
                    console.log('✅ Connected to XTM WebSocket');
                    this.subscribeToXTMTokens();
                    resolve();
                };

                this.xtmSocket.onmessage = (event) => {
                    try {
                        const data = JSON.parse(event.data);
                        this.handleXTMData(data);
                    } catch (error) {
                        console.error('❌ Error parsing XTM data:', error);
                    }
                };

                this.xtmSocket.onclose = (event) => {
                    clearTimeout(connectionTimeout);
                    console.log('🔌 XTM WebSocket closed:', event.code, event.reason);
                };

                this.xtmSocket.onerror = (error) => {
                    clearTimeout(connectionTimeout);
                    console.error('❌ XTM WebSocket error:', error);
                    resolve(); // Don't fail if XTM is unavailable
                };

            } catch (error) {
                console.error('❌ XTM connection error:', error);
                resolve(); // Don't fail if XTM is unavailable
            }
        });
    }

    /**
     * Start polling for new tokens from REST API
     */
    startTokenPolling() {
        console.log('🔄 Starting token polling...');

        // Poll for new tokens every 5 seconds
        this.pollingInterval = setInterval(async () => {
            try {
                await this.fetchNewTokens();
            } catch (error) {
                console.error('❌ Token polling error:', error);
            }
        }, 5000);

        // Initial fetch
        setTimeout(() => this.fetchNewTokens(), 1000);
    }

    /**
     * Fetch new tokens from PumpFun REST API with detailed token information
     */
    async fetchNewTokens() {
        try {
            console.log('🔍 Fetching new tokens from PumpFun...');

            // Fetch from REAL pump.fun board endpoints (same as website uses)
            const endpoints = [
                `${this.baseURL}/coins/latest?offset=0&limit=50`,  // Latest tokens (pump.fun/board)
                `${this.baseURL}/coins?offset=0&limit=50&sort=created_timestamp&order=DESC`,  // All coins sorted by newest
                `${this.baseURL}/coins/king-of-the-hill`,  // King of the hill
                `${this.baseURL}/coins/trending`  // Trending tokens
            ];

            for (const endpoint of endpoints) {
                try {
                    const response = await fetch(endpoint, {
                        method: 'GET',
                        headers: {
                            'Accept': 'application/json',
                            'User-Agent': 'ViperSniper/1.0',
                            'Origin': 'https://pump.fun',
                            'Referer': 'https://pump.fun/'
                        }
                    });

                    if (response.ok) {
                        const data = await response.json();
                        const tokens = Array.isArray(data) ? data : data.coins || [];

                        if (tokens.length > 0) {
                            console.log(`📊 Found ${tokens.length} tokens from ${endpoint}`);

                            for (const token of tokens) {
                                await this.processRealTokenData(token);
                            }
                        }
                    } else {
                        console.log(`⚠️ PumpFun API response from ${endpoint}:`, response.status);
                    }
                } catch (endpointError) {
                    console.error(`❌ Error fetching from ${endpoint}:`, endpointError);
                }
            }
        } catch (error) {
            console.error('❌ Error in fetchNewTokens:', error);
        }
    }

    /**
     * Process real token data from PumpFun API
     */
    async processRealTokenData(rawTokenData) {
        try {
            // Extract real token information
            const tokenMint = rawTokenData.mint || rawTokenData.address;

            if (!tokenMint || this.tokenCache.has(tokenMint)) {
                return; // Skip if no mint or already processed
            }

            console.log(`🔍 Processing real token: ${rawTokenData.name || 'Unknown'}`);

            // Fetch detailed token information
            const detailedToken = await this.fetchTokenDetails(tokenMint);

            // Combine raw data with detailed information
            const enhancedToken = {
                // Core identification
                mint: tokenMint,
                name: this.extractRealTokenName(rawTokenData, detailedToken),
                symbol: this.extractRealTokenSymbol(rawTokenData, detailedToken),

                // Real metadata
                description: rawTokenData.description || detailedToken?.description || '',
                image: rawTokenData.image_uri || detailedToken?.image || '',
                website: rawTokenData.website || detailedToken?.website || '',
                twitter: rawTokenData.twitter || detailedToken?.twitter || '',
                telegram: rawTokenData.telegram || detailedToken?.telegram || '',

                // Real market data
                price: parseFloat(rawTokenData.usd_market_cap) / parseFloat(rawTokenData.token_supply) || 0,
                marketCap: parseFloat(rawTokenData.usd_market_cap) || 0,
                volume24h: parseFloat(rawTokenData.volume_24h) || 0,
                liquidity: parseFloat(rawTokenData.liquidity) || 0,
                holders: parseInt(rawTokenData.holder_count) || 0,

                // Real timestamps
                createdTimestamp: new Date(rawTokenData.created_timestamp).getTime(),
                detectedAt: Date.now(),

                // Real creator info
                creator: rawTokenData.creator || '',

                // PumpFun specific data - Fixed URL format
                pumpFunUrl: this.generateCorrectPumpFunUrl(tokenMint, rawTokenData),
                bondingCurveProgress: parseFloat(rawTokenData.bonding_curve_progress) || 0,
                complete: rawTokenData.complete || false,

                // Source tracking
                source: 'PumpFun-Live',
                dataQuality: 'Real'
            };

            // Calculate real risk score
            enhancedToken.risk = this.calculateRealRiskScore(enhancedToken);

            // Add to cache
            this.tokenCache.set(tokenMint, enhancedToken);

            console.log(`✅ Real token processed: ${enhancedToken.name} (${enhancedToken.symbol})`);
            console.log(`🔗 PumpFun URL: ${enhancedToken.pumpFunUrl}`);

            // Notify subscribers with real token data
            this.notifySubscribers('newToken', enhancedToken);

        } catch (error) {
            console.error('❌ Error processing real token data:', error);
        }
    }

    /**
     * Fetch detailed token information from PumpFun
     */
    async fetchTokenDetails(tokenMint) {
        try {
            const response = await fetch(`${this.baseURL}/coins/${tokenMint}`, {
                method: 'GET',
                headers: {
                    'Accept': 'application/json',
                    'User-Agent': 'ViperSniper/1.0',
                    'Origin': 'https://pump.fun',
                    'Referer': 'https://pump.fun/'
                }
            });

            if (response.ok) {
                const tokenDetails = await response.json();
                console.log(`📋 Fetched detailed info for ${tokenMint}`);
                return tokenDetails;
            } else {
                console.log(`⚠️ Could not fetch details for ${tokenMint}: ${response.status}`);
                return null;
            }
        } catch (error) {
            console.error(`❌ Error fetching token details for ${tokenMint}:`, error);
            return null;
        }
    }

    /**
     * Extract real token name from API data
     */
    extractRealTokenName(rawData, detailedData) {
        // Priority order: detailed data, raw data, fallback
        const name = detailedData?.name ||
                    rawData.name ||
                    rawData.token_name ||
                    'Unknown Token';

        // Clean and validate the name
        return this.cleanTokenName(name);
    }

    /**
     * Extract real token symbol from API data
     */
    extractRealTokenSymbol(rawData, detailedData) {
        // Priority order: detailed data, raw data, fallback
        const symbol = detailedData?.symbol ||
                      rawData.symbol ||
                      rawData.token_symbol ||
                      'UNK';

        // Clean and validate the symbol
        return this.cleanTokenSymbol(symbol);
    }

    /**
     * Clean and validate token name
     */
    cleanTokenName(name) {
        if (!name || typeof name !== 'string') {
            return 'Unknown Token';
        }

        // Remove excessive whitespace and special characters
        let cleaned = name.trim().replace(/\s+/g, ' ');

        // Limit length
        if (cleaned.length > 50) {
            cleaned = cleaned.substring(0, 47) + '...';
        }

        // Ensure it's not empty after cleaning
        return cleaned || 'Unknown Token';
    }

    /**
     * Clean and validate token symbol
     */
    cleanTokenSymbol(symbol) {
        if (!symbol || typeof symbol !== 'string') {
            return 'UNK';
        }

        // Convert to uppercase and remove special characters
        let cleaned = symbol.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

        // Limit length
        if (cleaned.length > 10) {
            cleaned = cleaned.substring(0, 10);
        }

        // Ensure it's not empty after cleaning
        return cleaned || 'UNK';
    }

    /**
     * Generate correct PumpFun URL for token
     */
    generateCorrectPumpFunUrl(tokenMint, tokenData) {
        try {
            // Validate mint address
            if (!tokenMint || typeof tokenMint !== 'string') {
                console.error('❌ Invalid token mint for URL generation');
                return 'https://pump.fun';
            }

            // Clean mint address (remove any whitespace or special characters)
            const cleanMint = tokenMint.trim();

            // Validate mint address format (Solana addresses are typically 32-44 characters)
            if (cleanMint.length < 32 || cleanMint.length > 44) {
                console.warn(`⚠️ Unusual mint address length: ${cleanMint.length} for ${cleanMint}`);
            }

            // Generate the correct PumpFun URL
            const pumpFunUrl = `https://pump.fun/${cleanMint}`;

            console.log(`🔗 Generated PumpFun URL: ${pumpFunUrl}`);

            return pumpFunUrl;

        } catch (error) {
            console.error('❌ Error generating PumpFun URL:', error);
            return 'https://pump.fun';
        }
    }

    /**
     * Validate and fix token mint address
     */
    validateTokenMint(mint) {
        try {
            if (!mint || typeof mint !== 'string') {
                return null;
            }

            // Clean the mint address
            const cleaned = mint.trim();

            // Basic validation for Solana address format
            if (!/^[A-Za-z0-9]{32,44}$/.test(cleaned)) {
                console.warn(`⚠️ Invalid mint address format: ${cleaned}`);
                return null;
            }

            return cleaned;

        } catch (error) {
            console.error('❌ Error validating mint address:', error);
            return null;
        }
    }

    /**
     * Calculate real risk score based on actual market data
     */
    calculateRealRiskScore(tokenData) {
        let riskScore = 0;
        const factors = [];

        try {
            // Age-based risk (newer = riskier)
            const tokenAge = Date.now() - tokenData.createdTimestamp;
            const ageHours = tokenAge / (1000 * 60 * 60);

            if (ageHours < 1) {
                riskScore += 40;
                factors.push('Very new token (<1h)');
            } else if (ageHours < 24) {
                riskScore += 25;
                factors.push('New token (<24h)');
            } else if (ageHours < 168) { // 1 week
                riskScore += 15;
                factors.push('Recent token (<1w)');
            }

            // Liquidity-based risk
            if (tokenData.liquidity < 1000) {
                riskScore += 35;
                factors.push('Very low liquidity');
            } else if (tokenData.liquidity < 5000) {
                riskScore += 20;
                factors.push('Low liquidity');
            } else if (tokenData.liquidity < 10000) {
                riskScore += 10;
                factors.push('Moderate liquidity');
            }

            // Holder count risk
            if (tokenData.holders < 5) {
                riskScore += 30;
                factors.push('Very few holders');
            } else if (tokenData.holders < 20) {
                riskScore += 20;
                factors.push('Few holders');
            } else if (tokenData.holders < 100) {
                riskScore += 10;
                factors.push('Limited holders');
            }

            // Market cap risk
            if (tokenData.marketCap < 1000) {
                riskScore += 25;
                factors.push('Very low market cap');
            } else if (tokenData.marketCap < 10000) {
                riskScore += 15;
                factors.push('Low market cap');
            }

            // Metadata quality risk
            if (!tokenData.description || tokenData.description.length < 20) {
                riskScore += 15;
                factors.push('Poor description');
            }

            if (!tokenData.website && !tokenData.twitter && !tokenData.telegram) {
                riskScore += 20;
                factors.push('No social links');
            }

            // Name/symbol quality risk
            const suspiciousWords = ['test', 'scam', 'rug', 'fake', 'copy', 'clone'];
            const nameCheck = suspiciousWords.some(word =>
                tokenData.name.toLowerCase().includes(word) ||
                tokenData.symbol.toLowerCase().includes(word)
            );

            if (nameCheck) {
                riskScore += 40;
                factors.push('Suspicious name/symbol');
            }

            // Bonding curve progress (PumpFun specific)
            if (tokenData.bondingCurveProgress < 10) {
                riskScore += 15;
                factors.push('Low bonding curve progress');
            }

            // Cap the risk score
            riskScore = Math.min(riskScore, 100);

            console.log(`🎯 Risk analysis for ${tokenData.name}: ${riskScore}% (${factors.join(', ')})`);

            return {
                score: riskScore,
                factors: factors,
                recommendation: riskScore > 70 ? 'HIGH_RISK' :
                               riskScore > 40 ? 'MEDIUM_RISK' : 'LOW_RISK'
            };

        } catch (error) {
            console.error('❌ Error calculating risk score:', error);
            return {
                score: 50,
                factors: ['Risk calculation error'],
                recommendation: 'UNKNOWN_RISK'
            };
        }
    }

    /**
     * Attempt fallback connections if primary fails
     */
    async attemptFallbackConnections() {
        try {
            console.log('🔄 Attempting fallback to HTTP polling...');

            // Start HTTP polling as fallback
            this.startTokenPolling();
            this.isConnected = true;

            this.notifySubscribers('connected', {
                status: 'connected',
                mode: 'http-polling',
                message: 'Connected via HTTP polling fallback'
            });

        } catch (error) {
            console.error('❌ Fallback connections failed:', error);
            console.error('❌ SIMULATION MODE DISABLED - Cannot start trading without real API connection');

            this.notifySubscribers('connectionFailed', {
                status: 'failed',
                error: 'All connection attempts failed and simulation is disabled',
                message: 'Real trading mode requires live API connection'
            });

            throw new Error('Cannot start trading: Real API connection required (simulation disabled)');
        }
    }

    /**
     * Enhanced simulation with realistic market data
     */
    startEnhancedSimulation() {
        console.log('🎭 Starting enhanced simulation mode...');
        this.simulationMode = true;
        this.isConnected = true;

        this.notifySubscribers('connected', {
            status: 'connected',
            mode: 'enhanced-simulation',
            message: 'Running enhanced simulation with realistic data'
        });

        // Generate realistic token data every 8-15 seconds
        this.simulationInterval = setInterval(() => {
            this.generateRealisticToken();
        }, Math.random() * 7000 + 8000);

        // Generate initial token
        setTimeout(() => this.generateRealisticToken(), 2000);
    }

    /**
     * Subscribe to PumpFun token updates
     */
    subscribeToPumpFunTokens() {
        if (this.socket && this.socket.readyState === WebSocket.OPEN) {
            // Subscribe to new token events with filters
            const subscription = {
                method: "subscribeNewToken",
                filters: {
                    minLiquidity: 1000,
                    maxRisk: 80
                }
            };
            this.socket.send(JSON.stringify(subscription));
            console.log('📡 Subscribed to PumpFun token updates');
        }
    }

    /**
     * Subscribe to XTM token updates
     */
    subscribeToXTMTokens() {
        if (this.xtmSocket && this.xtmSocket.readyState === WebSocket.OPEN) {
            const subscribeMessage = {
                id: 1,
                method: 'subscribe',
                params: ['newTokens', 'trades']
            };

            this.xtmSocket.send(JSON.stringify(subscribeMessage));
            console.log('📡 Subscribed to XTM token updates');
        }
    }

    /**
     * Handle PumpFun WebSocket data with real token identification
     */
    handlePumpFunData(data) {
        try {
            console.log('📡 Received PumpFun WebSocket data:', data);

            if (data.txType === 'create') {
                // Real token creation event
                console.log('🆕 New token creation detected via WebSocket');
                this.handleRealTokenCreation(data);
            } else if (data.txType === 'buy' || data.txType === 'sell') {
                this.handleTradeUpdate(data);
            } else if (data.type === 'volume') {
                this.handleVolumeUpdate(data);
            } else if (data.method === 'subscribeNewToken') {
                // Subscription confirmation
                console.log('✅ Subscribed to new token events');
            }
        } catch (error) {
            console.error('❌ Error handling PumpFun data:', error);
        }
    }

    /**
     * Handle real token creation from WebSocket
     */
    async handleRealTokenCreation(data) {
        try {
            const tokenMint = data.mint;

            if (!tokenMint || this.tokenCache.has(tokenMint)) {
                return;
            }

            console.log(`🔍 Processing real token creation: ${tokenMint}`);

            // Fetch complete token information immediately
            const tokenDetails = await this.fetchTokenDetails(tokenMint);

            if (tokenDetails) {
                // Process with real data
                await this.processRealTokenData(tokenDetails);
            } else {
                // Fallback to WebSocket data
                const fallbackToken = this.parseTokenData(data);
                await this.processRealTokenData({
                    ...fallbackToken,
                    source: 'PumpFun-WS-Fallback'
                });
            }
        } catch (error) {
            console.error('❌ Error handling real token creation:', error);
        }
    }

    /**
     * Handle XTM WebSocket data
     */
    handleXTMData(data) {
        try {
            if (data.method === 'newToken') {
                this.processNewToken({
                    ...data.params,
                    source: 'XTM'
                });
            } else if (data.method === 'trade') {
                this.handleTradeUpdate(data.params);
            }
        } catch (error) {
            console.error('❌ Error handling XTM data:', error);
        }
    }

    /**
     * Parse raw token data into structured format
     */
    parseTokenData(data) {
        return {
            mint: data.mint,
            name: data.name || 'Unknown Token',
            symbol: data.symbol || 'UNK',
            description: data.description || '',
            image: data.image || '',
            createdTimestamp: data.timestamp || Date.now(),
            creator: data.creator || '',
            marketCap: data.marketCap || 0,
            price: data.price || 0,
            volume24h: data.volume24h || 0,
            holders: data.holders || 0,
            liquidity: data.liquidity || 0,
            status: 'detected',
            risk: this.calculateRiskScore(data)
        };
    }

    /**
     * Calculate risk score for token
     */
    calculateRiskScore(data) {
        let score = 0;
        
        // Check various risk factors
        if (!data.description || data.description.length < 10) score += 20;
        if (!data.image) score += 15;
        if (data.marketCap < 1000) score += 25;
        if (data.holders < 10) score += 30;
        if (data.liquidity < 500) score += 40;
        
        // Honeypot detection patterns
        if (data.name && data.name.toLowerCase().includes('test')) score += 50;
        if (data.symbol && data.symbol.length > 10) score += 30;
        
        return Math.min(score, 100);
    }

    /**
     * Handle trade data updates
     */
    handleTradeData(data) {
        const tokenData = this.tokenCache.get(data.mint);
        if (tokenData) {
            tokenData.lastTrade = {
                type: data.txType,
                amount: data.amount,
                price: data.price,
                timestamp: data.timestamp
            };
            this.notifySubscribers('tradeUpdate', tokenData);
        }
    }

    /**
     * Get token information by mint address
     */
    async getTokenInfo(mint) {
        try {
            const response = await fetch(`${this.baseURL}/coins/${mint}`);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return await response.json();
        } catch (error) {
            console.error('❌ Error fetching token info:', error);
            return null;
        }
    }

    /**
     * Get trending tokens
     */
    async getTrendingTokens() {
        try {
            const response = await fetch(`${this.baseURL}/coins/trending`);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const data = await response.json();
            return data.map(token => this.parseTokenData(token));
        } catch (error) {
            console.error('❌ Error fetching trending tokens:', error);
            return [];
        }
    }

    /**
     * Subscribe to API events
     */
    subscribe(callback) {
        this.subscribers.add(callback);
        return () => this.subscribers.delete(callback);
    }

    /**
     * Notify all subscribers of events
     */
    notifySubscribers(event, data) {
        this.subscribers.forEach(callback => {
            try {
                callback(event, data);
            } catch (error) {
                console.error('❌ Error in subscriber callback:', error);
            }
        });
    }

    /**
     * Handle reconnection logic
     */
    handleReconnect() {
        if (this.retryCount < this.maxRetries) {
            this.retryCount++;
            const delay = Math.pow(2, this.retryCount) * 1000; // Exponential backoff
            console.log(`🔄 Reconnecting in ${delay/1000}s (attempt ${this.retryCount}/${this.maxRetries})`);
            
            setTimeout(() => {
                this.connect();
            }, delay);
        } else {
            console.error('❌ Max reconnection attempts reached');
            this.notifySubscribers('maxRetriesReached', { retryCount: this.retryCount });
        }
    }

    /**
     * Generate simulated token data
     */
    generateSimulatedToken() {
        const tokenNames = [
            'Moon Rocket', 'Diamond Hands', 'To The Moon', 'Ape Strong', 'HODL Coin',
            'Pump Master', 'Degen Token', 'Alpha Coin', 'Bull Run', 'Lambo Dreams',
            'Rocket Fuel', 'Moon Shot', 'Diamond Token', 'Ape Coin', 'FOMO Token'
        ];

        const symbols = [
            'MOON', 'DIAM', 'PUMP', 'APE', 'HODL', 'BULL', 'ROCK', 'DEGEN', 'ALPHA', 'LAMBO'
        ];

        const randomName = tokenNames[Math.floor(Math.random() * tokenNames.length)];
        const randomSymbol = symbols[Math.floor(Math.random() * symbols.length)];

        const tokenData = {
            mint: this.generateRandomMint(),
            name: randomName,
            symbol: randomSymbol,
            description: `${randomName} - The next big thing in crypto!`,
            image: `https://via.placeholder.com/100x100?text=${randomSymbol}`,
            createdTimestamp: Date.now(),
            creator: this.generateRandomAddress(),
            marketCap: Math.random() * 100000 + 1000,
            price: Math.random() * 0.01 + 0.0001,
            volume24h: Math.random() * 50000 + 1000,
            holders: Math.floor(Math.random() * 100) + 5,
            liquidity: Math.random() * 10000 + 500,
            status: 'detected'
        };

        tokenData.risk = this.calculateRiskScore(tokenData);

        console.log('🎭 Generated simulated token:', tokenData.name);
        this.tokenCache.set(tokenData.mint, tokenData);
        this.notifySubscribers('newToken', tokenData);
    }

    /**
     * Generate random mint address
     */
    generateRandomMint() {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz123456789';
        let result = '';
        for (let i = 0; i < 44; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return result;
    }

    /**
     * Generate random wallet address
     */
    generateRandomAddress() {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz123456789';
        let result = '';
        for (let i = 0; i < 44; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return result;
    }

    /**
     * Start heartbeat to keep connection alive
     */
    startHeartbeat() {
        this.heartbeatInterval = setInterval(() => {
            if (this.socket && this.socket.readyState === WebSocket.OPEN) {
                this.socket.send(JSON.stringify({ type: 'ping' }));
            }
        }, 30000);
    }

    /**
     * Stop heartbeat
     */
    stopHeartbeat() {
        if (this.heartbeatInterval) {
            clearInterval(this.heartbeatInterval);
            this.heartbeatInterval = null;
        }
    }

    /**
     * Disconnect from API
     */
    disconnect() {
        this.stopHeartbeat();

        if (this.socket) {
            this.socket.close();
            this.socket = null;
        }

        if (this.simulationInterval) {
            clearInterval(this.simulationInterval);
            this.simulationInterval = null;
        }

        if (this.reconnectTimeout) {
            clearTimeout(this.reconnectTimeout);
            this.reconnectTimeout = null;
        }

        this.isConnected = false;
        this.simulationMode = false;
        console.log('🔌 Disconnected from PumpFun API');
    }

    /**
     * Get connection status
     */
    getStatus() {
        return {
            connected: this.isConnected,
            retryCount: this.retryCount,
            tokenCount: this.tokenCache.size
        };
    }
}

// Export for use in main application
window.PumpFunAPI = PumpFunAPI;
