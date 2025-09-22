/**
 * Advanced Token Analyzer
 * Provides precise success rate calculations based on comprehensive token analysis
 */

class TokenAnalyzer {
    constructor() {
        this.analysisCache = new Map();
        this.historicalData = new Map();
        this.marketIndicators = {
            overallSentiment: 0.65, // 0-1 scale
            volumeTrend: 0.7,
            liquidityHealth: 0.8
        };
        
        // Success rate calculation weights
        this.weights = {
            liquidityScore: 0.25,      // 25% - Token liquidity and market depth
            volumeScore: 0.20,         // 20% - Trading volume and activity
            holderScore: 0.15,         // 15% - Holder distribution and count
            contractScore: 0.15,       // 15% - Smart contract security
            marketCapScore: 0.10,      // 10% - Market capitalization stability
            ageScore: 0.10,           // 10% - Token age and maturity
            socialScore: 0.05         // 5% - Social media presence
        };
    }

    /**
     * Analyze token and calculate precise success rate
     */
    async analyzeToken(tokenData) {
        try {
            console.log(`🔍 Analyzing token: ${tokenData.name} (${tokenData.symbol})`);
            
            // Check cache first
            const cacheKey = `${tokenData.mint}_${Date.now() - (Date.now() % 300000)}`; // 5-minute cache
            if (this.analysisCache.has(cacheKey)) {
                return this.analysisCache.get(cacheKey);
            }

            // Perform comprehensive analysis
            const analysis = await this.performComprehensiveAnalysis(tokenData);
            
            // Cache the result
            this.analysisCache.set(cacheKey, analysis);
            
            console.log(`✅ Analysis complete for ${tokenData.symbol}: ${analysis.successRate}% success rate`);
            return analysis;
            
        } catch (error) {
            console.error('❌ Error analyzing token:', error);
            return this.getDefaultAnalysis(tokenData);
        }
    }

    /**
     * Perform comprehensive token analysis
     */
    async performComprehensiveAnalysis(tokenData) {
        const scores = {
            liquidityScore: await this.calculateLiquidityScore(tokenData),
            volumeScore: await this.calculateVolumeScore(tokenData),
            holderScore: await this.calculateHolderScore(tokenData),
            contractScore: await this.calculateContractScore(tokenData),
            marketCapScore: await this.calculateMarketCapScore(tokenData),
            ageScore: await this.calculateAgeScore(tokenData),
            socialScore: await this.calculateSocialScore(tokenData)
        };

        // Calculate weighted success rate
        let successRate = 0;
        for (const [metric, score] of Object.entries(scores)) {
            successRate += score * this.weights[metric];
        }

        // Apply market conditions modifier
        successRate = this.applyMarketConditions(successRate);
        
        // Ensure rate is between 0-100
        successRate = Math.max(0, Math.min(100, Math.round(successRate)));

        return {
            successRate,
            scores,
            analysis: this.generateAnalysisReport(scores, successRate),
            confidence: this.calculateConfidence(scores),
            recommendation: this.getRecommendation(successRate),
            riskFactors: this.identifyRiskFactors(scores),
            timestamp: Date.now()
        };
    }

    /**
     * Calculate liquidity score (0-100)
     */
    async calculateLiquidityScore(tokenData) {
        const liquidity = tokenData.liquidity || tokenData.marketCap * 0.1;
        const volume24h = tokenData.volume24h || 0;
        
        // Liquidity to volume ratio
        const liquidityRatio = volume24h > 0 ? liquidity / volume24h : 0;
        
        // Score based on liquidity depth
        let score = 0;
        if (liquidity >= 100000) score += 40; // $100k+ liquidity
        else if (liquidity >= 50000) score += 30;
        else if (liquidity >= 10000) score += 20;
        else score += 10;
        
        // Bonus for good liquidity ratio
        if (liquidityRatio >= 2) score += 30;
        else if (liquidityRatio >= 1) score += 20;
        else if (liquidityRatio >= 0.5) score += 10;
        
        // Bonding curve progress bonus
        if (tokenData.bondingCurveProgress >= 80) score += 30;
        else if (tokenData.bondingCurveProgress >= 50) score += 20;
        else if (tokenData.bondingCurveProgress >= 20) score += 10;
        
        return Math.min(100, score);
    }

    /**
     * Calculate volume score (0-100)
     */
    async calculateVolumeScore(tokenData) {
        const volume24h = tokenData.volume24h || 0;
        const marketCap = tokenData.marketCap || 1;
        
        // Volume to market cap ratio
        const volumeRatio = volume24h / marketCap;
        
        let score = 0;
        
        // Base volume score
        if (volume24h >= 100000) score += 40; // $100k+ volume
        else if (volume24h >= 50000) score += 30;
        else if (volume24h >= 10000) score += 20;
        else if (volume24h >= 1000) score += 10;
        
        // Volume ratio bonus
        if (volumeRatio >= 0.5) score += 30; // High turnover
        else if (volumeRatio >= 0.2) score += 20;
        else if (volumeRatio >= 0.1) score += 10;
        
        // Recent activity bonus
        const age = this.getTokenAgeInHours(tokenData);
        if (age < 24 && volume24h > 10000) score += 30; // New token with good volume
        
        return Math.min(100, score);
    }

    /**
     * Calculate holder score (0-100)
     */
    async calculateHolderScore(tokenData) {
        const holders = tokenData.holders || 0;
        const marketCap = tokenData.marketCap || 1;
        
        let score = 0;
        
        // Base holder count
        if (holders >= 1000) score += 40;
        else if (holders >= 500) score += 30;
        else if (holders >= 100) score += 20;
        else if (holders >= 50) score += 10;
        
        // Holder to market cap ratio (distribution)
        const holderRatio = holders / (marketCap / 1000);
        if (holderRatio >= 1) score += 30; // Good distribution
        else if (holderRatio >= 0.5) score += 20;
        else if (holderRatio >= 0.2) score += 10;
        
        // Growth potential bonus
        const age = this.getTokenAgeInHours(tokenData);
        if (age < 48 && holders > 100) score += 30; // Fast adoption
        
        return Math.min(100, score);
    }

    /**
     * Calculate contract security score (0-100)
     */
    async calculateContractScore(tokenData) {
        let score = 50; // Base score
        
        // Check for common security indicators
        if (tokenData.isVerified) score += 20;
        if (tokenData.hasLiquidity) score += 15;
        if (tokenData.isRenounced) score += 10;
        if (!tokenData.isMintable) score += 5;
        
        // Deduct for risk factors
        if (tokenData.isHoneypot) score -= 50;
        if (tokenData.hasHighTax) score -= 20;
        if (tokenData.hasAntiWhale) score -= 10;
        
        return Math.max(0, Math.min(100, score));
    }

    /**
     * Calculate market cap score (0-100)
     */
    async calculateMarketCapScore(tokenData) {
        const marketCap = tokenData.marketCap || 0;
        
        let score = 0;
        
        // Sweet spot for pump potential
        if (marketCap >= 10000 && marketCap <= 1000000) score += 40; // $10k-$1M
        else if (marketCap >= 1000 && marketCap <= 10000000) score += 30; // $1k-$10M
        else if (marketCap >= 100 && marketCap <= 100000000) score += 20; // $100-$100M
        else score += 10;
        
        // Stability bonus
        if (marketCap >= 50000) score += 30; // More stable
        else if (marketCap >= 10000) score += 20;
        else if (marketCap >= 1000) score += 10;
        
        // Growth potential
        if (marketCap < 100000) score += 30; // High growth potential
        
        return Math.min(100, score);
    }

    /**
     * Calculate age score (0-100)
     */
    async calculateAgeScore(tokenData) {
        const ageHours = this.getTokenAgeInHours(tokenData);
        
        let score = 0;
        
        // Age sweet spot
        if (ageHours >= 1 && ageHours <= 72) score += 40; // 1-72 hours
        else if (ageHours >= 0.5 && ageHours <= 168) score += 30; // 30min-1week
        else if (ageHours >= 0.1 && ageHours <= 720) score += 20; // 6min-1month
        else score += 10;
        
        // Survival bonus
        if (ageHours >= 24) score += 30; // Survived 24h
        else if (ageHours >= 6) score += 20; // Survived 6h
        else if (ageHours >= 1) score += 10; // Survived 1h
        
        // Early opportunity bonus
        if (ageHours < 2) score += 30; // Very early
        
        return Math.min(100, score);
    }

    /**
     * Calculate social score (0-100)
     */
    async calculateSocialScore(tokenData) {
        let score = 50; // Base score
        
        if (tokenData.website) score += 15;
        if (tokenData.twitter) score += 15;
        if (tokenData.telegram) score += 10;
        if (tokenData.discord) score += 10;
        
        return Math.min(100, score);
    }

    /**
     * Apply market conditions modifier
     */
    applyMarketConditions(baseScore) {
        const marketMultiplier = (
            this.marketIndicators.overallSentiment * 0.5 +
            this.marketIndicators.volumeTrend * 0.3 +
            this.marketIndicators.liquidityHealth * 0.2
        );
        
        return baseScore * (0.7 + marketMultiplier * 0.6); // 70-130% range
    }

    /**
     * Get token age in hours
     */
    getTokenAgeInHours(tokenData) {
        const now = Date.now();
        const created = tokenData.createdTimestamp || tokenData.detectedAt || now;
        return (now - created) / (1000 * 60 * 60);
    }

    /**
     * Calculate confidence level
     */
    calculateConfidence(scores) {
        const scoreValues = Object.values(scores);
        const avgScore = scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length;
        const variance = scoreValues.reduce((acc, score) => acc + Math.pow(score - avgScore, 2), 0) / scoreValues.length;
        
        // Lower variance = higher confidence
        return Math.max(0.3, Math.min(1.0, 1 - (variance / 2500)));
    }

    /**
     * Get recommendation based on success rate
     */
    getRecommendation(successRate) {
        if (successRate >= 85) return 'STRONG_BUY';
        if (successRate >= 70) return 'BUY';
        if (successRate >= 55) return 'HOLD';
        if (successRate >= 40) return 'WEAK_HOLD';
        return 'AVOID';
    }

    /**
     * Identify risk factors
     */
    identifyRiskFactors(scores) {
        const risks = [];
        
        if (scores.liquidityScore < 30) risks.push('Low liquidity');
        if (scores.volumeScore < 25) risks.push('Low trading volume');
        if (scores.holderScore < 20) risks.push('Few holders');
        if (scores.contractScore < 40) risks.push('Contract risks');
        if (scores.marketCapScore < 30) risks.push('Market cap concerns');
        
        return risks;
    }

    /**
     * Generate analysis report
     */
    generateAnalysisReport(scores, successRate) {
        return {
            summary: `Token shows ${successRate}% success probability based on comprehensive analysis`,
            strengths: this.getStrengths(scores),
            weaknesses: this.getWeaknesses(scores),
            outlook: this.getOutlook(successRate)
        };
    }

    /**
     * Get token strengths
     */
    getStrengths(scores) {
        const strengths = [];
        if (scores.liquidityScore >= 70) strengths.push('Strong liquidity');
        if (scores.volumeScore >= 70) strengths.push('High trading activity');
        if (scores.holderScore >= 70) strengths.push('Good holder base');
        if (scores.contractScore >= 80) strengths.push('Secure contract');
        if (scores.ageScore >= 70) strengths.push('Optimal timing');
        return strengths;
    }

    /**
     * Get token weaknesses
     */
    getWeaknesses(scores) {
        const weaknesses = [];
        if (scores.liquidityScore < 40) weaknesses.push('Limited liquidity');
        if (scores.volumeScore < 30) weaknesses.push('Low volume');
        if (scores.holderScore < 30) weaknesses.push('Small holder base');
        if (scores.contractScore < 50) weaknesses.push('Contract concerns');
        return weaknesses;
    }

    /**
     * Get outlook based on success rate
     */
    getOutlook(successRate) {
        if (successRate >= 80) return 'Excellent opportunity with high success probability';
        if (successRate >= 65) return 'Good opportunity with solid fundamentals';
        if (successRate >= 50) return 'Moderate opportunity with mixed signals';
        if (successRate >= 35) return 'Risky opportunity requiring caution';
        return 'High-risk opportunity with low success probability';
    }

    /**
     * Get default analysis for fallback
     */
    getDefaultAnalysis(tokenData) {
        return {
            successRate: 50,
            scores: {
                liquidityScore: 50,
                volumeScore: 50,
                holderScore: 50,
                contractScore: 50,
                marketCapScore: 50,
                ageScore: 50,
                socialScore: 50
            },
            analysis: {
                summary: 'Default analysis - insufficient data for precise calculation',
                strengths: [],
                weaknesses: ['Insufficient data'],
                outlook: 'Unable to determine outlook'
            },
            confidence: 0.3,
            recommendation: 'HOLD',
            riskFactors: ['Insufficient data for analysis'],
            timestamp: Date.now()
        };
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TokenAnalyzer;
} else {
    window.TokenAnalyzer = TokenAnalyzer;
}
