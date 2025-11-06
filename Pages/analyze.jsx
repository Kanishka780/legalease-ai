
import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Sparkles,
  FileSearch,
  Scale,
  AlertTriangle,
  CheckCircle,
  Loader2,
  ChevronRight,
  ArrowLeft,
  Brain,
  TrendingUp,
  Target
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function Analyze() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedDocId, setSelectedDocId] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisResults, setAnalysisResults] = useState({});
  const [activeAgent, setActiveAgent] = useState('context');
  const [user, setUser] = useState(null);

  useEffect(() => {
    base44.auth.me().then(setUser).catch(() => {});
    const params = new URLSearchParams(window.location.search);
    const docId = params.get('doc');
    if (docId) setSelectedDocId(docId);
  }, []);

  const { data: documents = [] } = useQuery({
    queryKey: ['documents'],
    queryFn: () => base44.entities.Document.list('-created_date'),
  });

  const { data: selectedDoc } = useQuery({
    queryKey: ['document', selectedDocId],
    queryFn: () => base44.entities.Document.filter({ id: selectedDocId }),
    enabled: !!selectedDocId,
    select: (data) => data[0],
  });

  const createAnalysisMutation = useMutation({
    mutationFn: (analysisData) => base44.entities.Analysis.create(analysisData),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['analyses'] }),
  });

  const runAgent = async (agentType) => {
    if (!selectedDoc) return;
    setAnalyzing(true);
    setActiveAgent(agentType);

    try {
      let prompt = '';
      let responseSchema = {};

      const userContext = `
User Profile Context:
- Business Type: ${user?.financial_background || 'individual'}
- Industry: ${user?.industry || 'general'}
- Risk Appetite: ${user?.risk_appetite || 'moderate'}
- Negotiation Power: ${user?.negotiation_power || 'medium'}
- Primary Goals: ${user?.primary_goals?.join(', ') || 'general protection'}
`;

      if (agentType === 'context') {
        prompt = `You are a Personalized Legal Context Agent. Analyze this document specifically from the user's perspective.

${userContext}

Document:
${selectedDoc.anonymized_content}

Provide a PERSONALIZED analysis addressing:
1. How this document aligns with the user's goals
2. Specific concerns based on their risk appetite
3. Industry-specific considerations
4. Recommendations tailored to their negotiation power
5. Personal action items

Make it conversational and directly address the user.`;

        responseSchema = {
          type: "object",
          properties: {
            personalized_summary: { type: "string" },
            goal_alignment: {
              type: "object",
              properties: {
                matching_goals: { type: "array", items: { type: "string" } },
                conflicting_areas: { type: "array", items: { type: "string" } }
              }
            },
            risk_assessment_for_you: { type: "string" },
            industry_insights: { type: "array", items: { type: "string" } },
            personalized_recommendations: { type: "array", items: { type: "string" } },
            action_items: { type: "array", items: { type: "string" } },
            risk_level: { type: "string", enum: ["low", "medium", "high", "critical"] }
          }
        };
      } else if (agentType === 'negotiation') {
        prompt = `You are a Negotiation Co-Pilot. Analyze this contract and provide negotiation strategy tailored to the user.

${userContext}

Document:
${selectedDoc.anonymized_content}

Given their negotiation power level, provide:
1. Clauses you SHOULD push back on (be specific based on their leverage)
2. Alternative language suggestions
3. Trade-off strategies based on their goals
4. Timing and approach recommendations
5. Expected outcomes and fallback positions`;

        responseSchema = {
          type: "object",
          properties: {
            negotiation_strategy: { type: "string" },
            priority_items: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  clause: { type: "string" },
                  why_negotiate: { type: "string" },
                  suggested_alternative: { type: "string" },
                  leverage_required: { type: "string" },
                  priority: { type: "string", enum: ["must-have", "nice-to-have", "optional"] }
                }
              }
            },
            trade_offs: { type: "array", items: { type: "string" } },
            timing_advice: { type: "string" },
            expected_outcome: { type: "string" },
            risk_level: { type: "string", enum: ["low", "medium", "high", "critical"] }
          }
        };
      } else if (agentType === 'future') {
        prompt = `You are a Future Impact Teller. Predict long-term implications of this document for the user.

${userContext}

Document:
${selectedDoc.anonymized_content}

Analyze:
1. Short-term implications (0-6 months)
2. Medium-term implications (6-18 months)
3. Long-term implications (18+ months)
4. Financial impact projections
5. Potential scenarios (best case, worst case, most likely)
6. Exit strategy considerations`;

        responseSchema = {
          type: "object",
          properties: {
            timeline_analysis: {
              type: "object",
              properties: {
                short_term: { type: "array", items: { type: "string" } },
                medium_term: { type: "array", items: { type: "string" } },
                long_term: { type: "array", items: { type: "string" } }
              }
            },
            financial_projections: { type: "string" },
            scenarios: {
              type: "object",
              properties: {
                best_case: { type: "string" },
                worst_case: { type: "string" },
                most_likely: { type: "string" }
              }
            },
            exit_considerations: { type: "array", items: { type: "string" } },
            risk_level: { type: "string", enum: ["low", "medium", "high", "critical"] }
          }
        };
      }

      const result = await base44.integrations.Core.InvokeLLM({
        prompt,
        response_json_schema: responseSchema
      });

      const analysisData = {
        document_id: selectedDoc.id,
        agent_type: agentType,
        prompt_used: prompt,
        result: result,
        summary: result.personalized_summary || result.negotiation_strategy || result.financial_projections || 'Analysis completed',
        key_findings: result.personalized_recommendations || result.priority_items || result.exit_considerations || [],
        risk_level: result.risk_level || 'medium'
      };

      await createAnalysisMutation.mutateAsync(analysisData);
      setAnalysisResults(prev => ({ ...prev, [agentType]: result }));
    } catch (error) {
      console.error('Analysis error:', error);
      alert('Analysis failed. Please try again.');
    } finally {
      setAnalyzing(false);
    }
  };

  const getRiskColor = (risk) => {
    const colors = {
      low: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
      medium: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
      high: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
      critical: 'bg-red-500/20 text-red-300 border-red-500/30'
    };
    return colors[risk] || colors.medium;
  };

  const getPriorityColor = (priority) => {
    const colors = {
      'must-have': 'bg-red-500/20 text-red-300 border-red-500/30',
      'nice-to-have': 'bg-amber-500/20 text-amber-300 border-amber-500/30',
      'optional': 'bg-blue-500/20 text-blue-300 border-blue-500/30'
    };
    return colors[priority] || colors['nice-to-have'];
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center gap-4 mb-8">
          <Button
            variant="outline"
            size="icon"
            onClick={() => navigate(createPageUrl("Dashboard"))}
            className="border-blue-500/30 bg-slate-900/50 text-blue-300 hover:bg-blue-500/10"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-white">
              Personalized AI Analysis
            </h1>
            <p className="text-slate-400 mt-1">
              Insights tailored to your {user?.financial_background || 'business'} profile
            </p>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <Card className="border-blue-500/20 bg-slate-900/50 backdrop-blur-xl">
              <CardHeader className="border-b border-slate-800/50">
                <CardTitle className="flex items-center gap-2 text-white">
                  <FileSearch className="w-5 h-5 text-blue-400" />
                  Select Document
                </CardTitle>
              </CardHeader>
              <CardContent className="p-4">
                {documents.length === 0 ? (
                  <div className="text-center py-8 text-slate-500">
                    <p className="mb-4">No documents uploaded</p>
                    <Button onClick={() => navigate(createPageUrl("Upload"))} className="bg-blue-600 hover:bg-blue-500">
                      Upload Document
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {documents.map((doc) => (
                      <button
                        key={doc.id}
                        onClick={() => setSelectedDocId(doc.id)}
                        className={`w-full text-left p-3 rounded-lg border-2 transition-all ${
                          selectedDocId === doc.id
                            ? 'border-blue-500 bg-blue-500/10'
                            : 'border-slate-700 hover:border-slate-600 bg-slate-800/30'
                        }`}
                      >
                        <p className="font-medium text-white text-sm truncate">
                          {doc.title}
                        </p>
                        <Badge variant="outline" className="text-xs border-blue-500/30 text-blue-400 mt-1">
                          {doc.document_type}
                        </Badge>
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {selectedDoc && (
              <Card className="border-blue-500/20 bg-slate-900/50 backdrop-blur-xl mt-6">
                <CardHeader className="border-b border-slate-800/50">
                  <CardTitle className="text-base text-white">Document Preview</CardTitle>
                </CardHeader>
                <CardContent className="p-4">
                  <div className="bg-slate-800/50 rounded-lg p-3 text-xs font-mono text-slate-300 max-h-64 overflow-y-auto">
                    {selectedDoc.anonymized_content.substring(0, 500)}...
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          <div className="lg:col-span-2">
            <Card className="border-blue-500/20 bg-slate-900/50 backdrop-blur-xl">
              <CardHeader className="border-b border-slate-800/50">
                <CardTitle className="flex items-center gap-2 text-white">
                  <Sparkles className="w-5 h-5 text-indigo-400" />
                  Personalized AI Analysis Agents
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                {!selectedDoc ? (
                  <div className="text-center py-12 text-slate-500">
                    <FileSearch className="w-16 h-16 text-slate-700 mx-auto mb-4" />
                    <p>Select a document to begin personalized analysis</p>
                  </div>
                ) : (
                  <Tabs value={activeAgent} onValueChange={setActiveAgent}>
                    <TabsList className="grid w-full grid-cols-3 mb-6 bg-slate-800/50">
                      <TabsTrigger value="context" className="data-[state=active]:bg-blue-600 data-[state=active]:text-white">Context</TabsTrigger>
                      <TabsTrigger value="negotiation" className="data-[state=active]:bg-indigo-600 data-[state=active]:text-white">Negotiate</TabsTrigger>
                      <TabsTrigger value="future" className="data-[state=active]:bg-purple-600 data-[state=active]:text-white">Future</TabsTrigger>
                    </TabsList>

                    <TabsContent value="context" className="space-y-4">
                      <div className="bg-gradient-to-r from-blue-900/30 to-indigo-900/30 rounded-lg p-4 border border-blue-500/20">
                        <h3 className="font-semibold text-white mb-2 flex items-center gap-2">
                          <Brain className="w-4 h-4 text-blue-400" />
                          Personalized Legal Context Agent
                        </h3>
                        <p className="text-sm text-slate-300 mb-4">
                          AI-powered insights tailored to your {user?.financial_background || 'profile'}, {user?.risk_appetite || 'moderate'} risk appetite, and specific goals.
                        </p>
                        <Button
                          onClick={() => runAgent('context')}
                          disabled={analyzing}
                          className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500"
                        >
                          {analyzing && activeAgent === 'context' ? (
                            <>
                              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                              Analyzing...
                            </>
                          ) : (
                            <>
                              Generate Personalized Analysis
                              <ChevronRight className="w-4 h-4 ml-2" />
                            </>
                          )}
                        </Button>
                      </div>

                      <AnimatePresence>
                        {analysisResults.context && (
                          <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="space-y-4"
                          >
                            <Card className="border-l-4 border-l-blue-500 bg-slate-800/50">
                              <CardHeader className="bg-gradient-to-r from-blue-600/10 to-indigo-600/10">
                                <div className="flex items-center justify-between">
                                  <CardTitle className="text-lg text-white flex items-center gap-2">
                                    <Sparkles className="w-5 h-5 text-blue-400" />
                                    Your Personalized AI Analysis
                                  </CardTitle>
                                  <Badge className={getRiskColor(analysisResults.context.risk_level)}>
                                    {analysisResults.context.risk_level} risk
                                  </Badge>
                                </div>
                              </CardHeader>
                              <CardContent className="space-y-6 p-6">
                                {/* Main Summary */}
                                <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-4">
                                  <h4 className="font-semibold text-white mb-3 flex items-center gap-2">
                                    <Target className="w-5 h-5 text-blue-400" />
                                    Personalized Summary for You
                                  </h4>
                                  <p className="text-slate-300 leading-relaxed">{analysisResults.context.personalized_summary}</p>
                                </div>

                                {/* Risk Assessment */}
                                {analysisResults.context.risk_assessment_for_you && (
                                  <div className="bg-gradient-to-r from-orange-900/20 to-red-900/20 border border-orange-500/30 rounded-lg p-4">
                                    <h4 className="font-semibold text-white mb-3 flex items-center gap-2">
                                      <AlertTriangle className="w-5 h-5 text-orange-400" />
                                      Risk Analysis Based on Your Profile
                                    </h4>
                                    <p className="text-slate-300 leading-relaxed">{analysisResults.context.risk_assessment_for_you}</p>
                                  </div>
                                )}

                                {/* Goal Alignment */}
                                {analysisResults.context.goal_alignment && (
                                  <div>
                                    <h4 className="font-semibold text-white mb-3 text-lg">📊 Alignment with Your Goals</h4>
                                    <div className="grid md:grid-cols-2 gap-4">
                                      {analysisResults.context.goal_alignment.matching_goals?.length > 0 && (
                                        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
                                          <p className="text-sm font-semibold text-emerald-400 mb-3 flex items-center gap-2">
                                            <CheckCircle className="w-4 h-4" />
                                            ✅ Matches Your Goals
                                          </p>
                                          <ul className="space-y-2">
                                            {analysisResults.context.goal_alignment.matching_goals.map((goal, idx) => (
                                              <li key={idx} className="text-sm text-slate-300 flex items-start gap-2 bg-emerald-500/5 p-2 rounded">
                                                <span className="text-emerald-400 mt-0.5">●</span>
                                                <span className="flex-1">{goal}</span>
                                              </li>
                                            ))}
                                          </ul>
                                        </div>
                                      )}
                                      {analysisResults.context.goal_alignment.conflicting_areas?.length > 0 && (
                                        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
                                          <p className="text-sm font-semibold text-red-400 mb-3 flex items-center gap-2">
                                            <AlertTriangle className="w-4 h-4" />
                                            ⚠️ Areas of Concern
                                          </p>
                                          <ul className="space-y-2">
                                            {analysisResults.context.goal_alignment.conflicting_areas.map((area, idx) => (
                                              <li key={idx} className="text-sm text-slate-300 flex items-start gap-2 bg-red-500/5 p-2 rounded">
                                                <span className="text-red-400 mt-0.5">●</span>
                                                <span className="flex-1">{area}</span>
                                              </li>
                                            ))}
                                          </ul>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                )}

                                {/* Industry Insights */}
                                {analysisResults.context.industry_insights?.length > 0 && (
                                  <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-lg p-4">
                                    <h4 className="font-semibold text-white mb-3 flex items-center gap-2">
                                      <Brain className="w-5 h-5 text-indigo-400" />
                                      Industry-Specific Insights for {user?.industry || 'Your Sector'}
                                    </h4>
                                    <ul className="space-y-2">
                                      {analysisResults.context.industry_insights.map((insight, idx) => (
                                        <li key={idx} className="text-sm text-slate-300 flex items-start gap-2 bg-indigo-500/5 p-3 rounded">
                                          <span className="text-indigo-400 mt-0.5 font-bold">{idx + 1}.</span>
                                          <span className="flex-1">{insight}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}

                                {/* Personalized Recommendations */}
                                {analysisResults.context.personalized_recommendations?.length > 0 && (
                                  <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-4">
                                    <h4 className="font-semibold text-white mb-3 flex items-center gap-2">
                                      <Target className="w-5 h-5 text-blue-400" />
                                      Tailored Recommendations for You
                                    </h4>
                                    <ul className="space-y-2">
                                      {analysisResults.context.personalized_recommendations.map((rec, idx) => (
                                        <li key={idx} className="text-sm text-slate-300 flex items-start gap-2 bg-blue-500/5 p-3 rounded border-l-2 border-blue-400">
                                          <span className="text-blue-400 mt-0.5">▶</span>
                                          <span className="flex-1">{rec}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}

                                {/* Action Items */}
                                {analysisResults.context.action_items?.length > 0 && (
                                  <div className="bg-gradient-to-r from-purple-900/20 to-pink-900/20 border-2 border-purple-500/30 rounded-lg p-4">
                                    <h4 className="font-semibold text-white mb-3 flex items-center gap-2 text-lg">
                                      <CheckCircle className="w-5 h-5 text-purple-400" />
                                      🎯 Your Action Items
                                    </h4>
                                    <ul className="space-y-3">
                                      {analysisResults.context.action_items.map((item, idx) => (
                                        <li key={idx} className="text-sm text-white bg-gradient-to-r from-purple-500/10 to-pink-500/10 p-3 rounded-lg border border-purple-500/20 font-medium">
                                          <span className="text-purple-400 mr-2">{idx + 1}.</span>
                                          {item}
                                        </li>
                                      ))}
                                    </ul>
                                  </div>
                                )}
                              </CardContent>
                            </Card>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </TabsContent>

                    <TabsContent value="negotiation" className="space-y-4">
                      <div className="bg-gradient-to-r from-indigo-900/30 to-purple-900/30 rounded-lg p-4 border border-indigo-500/20">
                        <h3 className="font-semibold text-white mb-2 flex items-center gap-2">
                          <Scale className="w-4 h-4 text-indigo-400" />
                          Personalized Negotiation Co-Pilot
                        </h3>
                        <p className="text-sm text-slate-300 mb-4">
                          AI-driven negotiation strategy based on your {user?.negotiation_power || 'medium'} leverage and specific goals.
                        </p>
                        <Button
                          onClick={() => runAgent('negotiation')}
                          disabled={analyzing}
                          className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500"
                        >
                          {analyzing && activeAgent === 'negotiation' ? (
                            <>
                              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                              Analyzing...
                            </>
                          ) : (
                            <>
                              Get Personalized Strategy
                              <ChevronRight className="w-4 h-4 ml-2" />
                            </>
                          )}
                        </Button>
                      </div>

                      <AnimatePresence>
                        {analysisResults.negotiation && (
                          <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="space-y-4"
                          >
                            <Card className="border-l-4 border-l-indigo-500 bg-slate-800/50">
                              <CardHeader className="bg-gradient-to-r from-indigo-600/10 to-purple-600/10">
                                <div className="flex items-center justify-between">
                                  <CardTitle className="text-lg text-white flex items-center gap-2">
                                    <Sparkles className="w-5 h-5 text-indigo-400" />
                                    Your Personalized Negotiation Playbook
                                  </CardTitle>
                                  <Badge className={getRiskColor(analysisResults.negotiation.risk_level)}>
                                    {analysisResults.negotiation.risk_level} risk
                                  </Badge>
                                </div>
                              </CardHeader>
                              <CardContent className="space-y-6 p-6">
                                {analysisResults.negotiation.negotiation_strategy && (
                                  <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-lg p-4">
                                    <h4 className="font-semibold text-white mb-3 text-lg">💡 Strategy Overview for You</h4>
                                    <p className="text-slate-300 leading-relaxed">{analysisResults.negotiation.negotiation_strategy}</p>
                                  </div>
                                )}

                                {analysisResults.negotiation.priority_items?.length > 0 && (
                                  <div>
                                    <h4 className="font-semibold text-white mb-4 text-lg">🎯 Priority Negotiation Points</h4>
                                    <div className="space-y-4">
                                      {analysisResults.negotiation.priority_items.map((item, idx) => (
                                        <div key={idx} className="bg-indigo-500/10 border-2 border-indigo-500/30 rounded-lg p-4 hover:border-indigo-500/50 transition-all">
                                          <div className="flex items-start justify-between mb-3">
                                            <h5 className="font-semibold text-white text-base flex items-center gap-2">
                                              <span className="bg-indigo-600 text-white w-6 h-6 rounded-full flex items-center justify-center text-xs">{idx + 1}</span>
                                              {item.clause}
                                            </h5>
                                            <Badge className={getPriorityColor(item.priority)} variant="outline">
                                              {item.priority}
                                            </Badge>
                                          </div>
                                          <div className="space-y-3 ml-8">
                                            <div className="bg-orange-500/10 border-l-2 border-orange-400 p-3 rounded">
                                              <p className="text-xs font-semibold text-orange-400 mb-1">⚠️ Why You Should Negotiate:</p>
                                              <p className="text-sm text-slate-300">{item.why_negotiate}</p>
                                            </div>
                                            <div className="bg-emerald-500/10 border-l-2 border-emerald-400 p-3 rounded">
                                              <p className="text-xs font-semibold text-emerald-400 mb-1">✅ Suggested Alternative:</p>
                                              <p className="text-sm text-slate-300">{item.suggested_alternative}</p>
                                            </div>
                                            <div className="bg-blue-500/10 p-2 rounded text-xs">
                                              <span className="text-slate-400">Leverage Required:</span>
                                              <span className="text-blue-300 font-medium ml-2">{item.leverage_required}</span>
                                            </div>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {analysisResults.negotiation.timing_advice && (
                                  <div className="bg-gradient-to-r from-blue-900/20 to-cyan-900/20 border border-blue-500/30 rounded-lg p-4">
                                    <h4 className="font-semibold text-white mb-3 flex items-center gap-2">
                                      ⏱️ Timing Strategy for You
                                    </h4>
                                    <p className="text-slate-300 leading-relaxed">{analysisResults.negotiation.timing_advice}</p>
                                  </div>
                                )}
                              </CardContent>
                            </Card>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </TabsContent>

                    <TabsContent value="future" className="space-y-4">
                      <div className="bg-gradient-to-r from-purple-900/30 to-pink-900/30 rounded-lg p-4 border border-purple-500/20">
                        <h3 className="font-semibold text-white mb-2 flex items-center gap-2">
                          <TrendingUp className="w-4 h-4 text-purple-400" />
                          Future Impact Teller
                        </h3>
                        <p className="text-sm text-slate-300 mb-4">
                          Predict long-term implications based on your financial background and goals.
                        </p>
                        <Button
                          onClick={() => runAgent('future')}
                          disabled={analyzing}
                          className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500"
                        >
                          {analyzing && activeAgent === 'future' ? (
                            <>
                              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                              Analyzing...
                            </>
                          ) : (
                            <>
                              Predict Future Impact
                              <ChevronRight className="w-4 h-4 ml-2" />
                            </>
                          )}
                        </Button>
                      </div>

                      <AnimatePresence>
                        {analysisResults.future && (
                          <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="space-y-4"
                          >
                            <Card className="border-l-4 border-l-purple-500 bg-slate-800/50">
                              <CardHeader>
                                <div className="flex items-center justify-between">
                                  <CardTitle className="text-lg text-white">Future Implications</CardTitle>
                                  <Badge className={getRiskColor(analysisResults.future.risk_level)}>
                                    {analysisResults.future.risk_level} risk
                                  </Badge>
                                </div>
                              </CardHeader>
                              <CardContent className="space-y-4">
                                {analysisResults.future.timeline_analysis && (
                                  <div className="space-y-3">
                                    {analysisResults.future.timeline_analysis.short_term?.length > 0 && (
                                      <div>
                                        <h4 className="font-semibold text-white mb-2 text-sm">📅 Short-Term (0-6 months)</h4>
                                        <ul className="space-y-1">
                                          {analysisResults.future.timeline_analysis.short_term.map((item, idx) => (
                                            <li key={idx} className="text-sm text-slate-300 pl-3 border-l-2 border-blue-500/30">{item}</li>
                                          ))}
                                        </ul>
                                      </div>
                                    )}

                                    {analysisResults.future.timeline_analysis.medium_term?.length > 0 && (
                                      <div>
                                        <h4 className="font-semibold text-white mb-2 text-sm">📊 Medium-Term (6-18 months)</h4>
                                        <ul className="space-y-1">
                                          {analysisResults.future.timeline_analysis.medium_term.map((item, idx) => (
                                            <li key={idx} className="text-sm text-slate-300 pl-3 border-l-2 border-indigo-500/30">{item}</li>
                                          ))}
                                        </ul>
                                      </div>
                                    )}

                                    {analysisResults.future.timeline_analysis.long_term?.length > 0 && (
                                      <div>
                                        <h4 className="font-semibold text-white mb-2 text-sm">🔮 Long-Term (18+ months)</h4>
                                        <ul className="space-y-1">
                                          {analysisResults.future.timeline_analysis.long_term.map((item, idx) => (
                                            <li key={idx} className="text-sm text-slate-300 pl-3 border-l-2 border-purple-500/30">{item}</li>
                                          ))}
                                        </ul>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {analysisResults.future.scenarios && (
                                  <div className="grid gap-3">
                                    <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-3">
                                      <h5 className="text-xs font-semibold text-emerald-400 mb-1">✓ Best Case</h5>
                                      <p className="text-sm text-slate-300">{analysisResults.future.scenarios.best_case}</p>
                                    </div>
                                    <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3">
                                      <h5 className="text-xs font-semibold text-amber-400 mb-1">→ Most Likely</h5>
                                      <p className="text-sm text-slate-300">{analysisResults.future.scenarios.most_likely}</p>
                                    </div>
                                    <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3">
                                      <h5 className="text-xs font-semibold text-red-400 mb-1">✗ Worst Case</h5>
                                      <p className="text-sm text-slate-300">{analysisResults.future.scenarios.worst_case}</p>
                                    </div>
                                  </div>
                                )}
                              </CardContent>
                            </Card>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </TabsContent>
                  </Tabs>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
import { useState, useEffect } from "react";