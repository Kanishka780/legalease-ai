import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  GitCompare, 
  FileText, 
  ArrowRight,
  Loader2,
  AlertCircle,
  CheckCircle,
  MinusCircle,
  PlusCircle
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";

export default function Compare() {
  const queryClient = useQueryClient();
  const [documentA, setDocumentA] = useState('');
  const [documentB, setDocumentB] = useState('');
  const [comparing, setComparing] = useState(false);
  const [comparisonResult, setComparisonResult] = useState(null);

  const { data: documents = [] } = useQuery({
    queryKey: ['documents'],
    queryFn: () => base44.entities.Document.list('-created_date'),
  });

  const createComparisonMutation = useMutation({
    mutationFn: (compData) => base44.entities.Comparison.create(compData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['comparisons'] });
      toast.success('Comparison completed successfully!');
    },
  });

  const runComparison = async () => {
    if (!documentA || !documentB) {
      toast.error('Please select two documents to compare');
      return;
    }

    if (documentA === documentB) {
      toast.error('Please select two different documents');
      return;
    }

    setComparing(true);
    setComparisonResult(null);

    try {
      const docA = documents.find(d => d.id === documentA);
      const docB = documents.find(d => d.id === documentB);

      if (!docA || !docB) {
        toast.error('Documents not found');
        return;
      }

      const prompt = `You are a legal document comparison specialist. Compare these two anonymized legal documents and provide detailed analysis.

Document A (${docA.title}):
${docA.anonymized_content}

Document B (${docB.title}):
${docB.anonymized_content}

Provide:
1. A comprehensive list of differences between the documents
2. Identify additions, deletions, and modifications
3. Assess the significance of each difference (minor, moderate, major, critical)
4. Provide an overall summary of changes
5. Recommend which version is more favorable and why

Analyze the differences systematically and provide actionable insights.`;

      const responseSchema = {
        type: "object",
        properties: {
          differences: {
            type: "array",
            items: {
              type: "object",
              properties: {
                type: { 
                  type: "string", 
                  enum: ["added", "removed", "modified"] 
                },
                section: { type: "string" },
                description: { type: "string" },
                significance: { 
                  type: "string", 
                  enum: ["minor", "moderate", "major", "critical"] 
                }
              }
            }
          },
          summary: { type: "string" },
          recommendation: { type: "string" },
          favored_document: { 
            type: "string",
            enum: ["document_a", "document_b", "neutral"]
          }
        }
      };

      const result = await base44.integrations.Core.InvokeLLM({
        prompt,
        response_json_schema: responseSchema
      });

      setComparisonResult(result);

      const comparisonData = {
        document_a_id: documentA,
        document_b_id: documentB,
        differences: result.differences || [],
        summary: result.summary || 'Comparison completed',
        recommendation: result.recommendation || 'No specific recommendation'
      };

      await createComparisonMutation.mutateAsync(comparisonData);
    } catch (error) {
      console.error('Comparison error:', error);
      toast.error('Comparison failed. Please try again.');
    } finally {
      setComparing(false);
    }
  };

  const getChangeIcon = (type) => {
    switch (type) {
      case 'added':
        return <PlusCircle className="w-4 h-4 text-emerald-400" />;
      case 'removed':
        return <MinusCircle className="w-4 h-4 text-red-400" />;
      case 'modified':
        return <AlertCircle className="w-4 h-4 text-orange-400" />;
      default:
        return <CheckCircle className="w-4 h-4 text-blue-400" />;
    }
  };

  const getChangeColor = (type) => {
    const colors = {
      added: 'bg-emerald-500/10 border-emerald-500/30',
      removed: 'bg-red-500/10 border-red-500/30',
      modified: 'bg-orange-500/10 border-orange-500/30'
    };
    return colors[type] || 'bg-slate-800/50 border-slate-700';
  };

  const getSignificanceColor = (significance) => {
    const colors = {
      minor: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
      moderate: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
      major: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
      critical: 'bg-red-500/20 text-red-300 border-red-500/30'
    };
    return colors[significance] || colors.minor;
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-2 flex items-center gap-3">
            <GitCompare className="w-10 h-10 text-purple-400" />
            Document Comparison
          </h1>
          <p className="text-slate-400">
            Compare two versions of a document to identify changes and differences
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-2 gap-6 mb-6">
          <Card className="border-blue-500/20 bg-slate-900/50 backdrop-blur-xl">
            <CardHeader className="border-b border-slate-800/50">
              <CardTitle className="flex items-center gap-2 text-lg text-white">
                <FileText className="w-5 h-5 text-blue-400" />
                Document A
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              <Select value={documentA} onValueChange={setDocumentA}>
                <SelectTrigger className="bg-slate-800/50 border-slate-700 text-white">
                  <SelectValue placeholder="Select first document" />
                </SelectTrigger>
                <SelectContent className="bg-slate-900 border-slate-700">
                  {documents.map((doc) => (
                    <SelectItem key={doc.id} value={doc.id}>
                      {doc.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {documentA && (
                <div className="mt-4">
                  <p className="text-xs text-slate-500 mb-2">Preview:</p>
                  <div className="bg-slate-800/50 rounded-lg p-3 text-xs font-mono text-slate-400 max-h-40 overflow-y-auto">
                    {documents.find(d => d.id === documentA)?.anonymized_content.substring(0, 300)}...
                  </div>
                  <Badge variant="outline" className="mt-2 text-xs border-blue-500/30 text-blue-400">
                    {documents.find(d => d.id === documentA)?.document_type}
                  </Badge>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-purple-500/20 bg-slate-900/50 backdrop-blur-xl">
            <CardHeader className="border-b border-slate-800/50">
              <CardTitle className="flex items-center gap-2 text-lg text-white">
                <FileText className="w-5 h-5 text-purple-400" />
                Document B
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              <Select value={documentB} onValueChange={setDocumentB}>
                <SelectTrigger className="bg-slate-800/50 border-slate-700 text-white">
                  <SelectValue placeholder="Select second document" />
                </SelectTrigger>
                <SelectContent className="bg-slate-900 border-slate-700">
                  {documents.map((doc) => (
                    <SelectItem key={doc.id} value={doc.id}>
                      {doc.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {documentB && (
                <div className="mt-4">
                  <p className="text-xs text-slate-500 mb-2">Preview:</p>
                  <div className="bg-slate-800/50 rounded-lg p-3 text-xs font-mono text-slate-400 max-h-40 overflow-y-auto">
                    {documents.find(d => d.id === documentB)?.anonymized_content.substring(0, 300)}...
                  </div>
                  <Badge variant="outline" className="mt-2 text-xs border-purple-500/30 text-purple-400">
                    {documents.find(d => d.id === documentB)?.document_type}
                  </Badge>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="flex justify-center mb-6">
          <Button
            onClick={runComparison}
            disabled={!documentA || !documentB || comparing}
            size="lg"
            className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500"
          >
            {comparing ? (
              <>
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                Analyzing Differences...
              </>
            ) : (
              <>
                <GitCompare className="w-5 h-5 mr-2" />
                Compare Documents
                <ArrowRight className="w-5 h-5 ml-2" />
              </>
            )}
          </Button>
        </div>

        <AnimatePresence>
          {comparisonResult && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <Card className="border-purple-500/20 bg-slate-900/50 backdrop-blur-xl border-l-4 border-l-purple-500">
                <CardHeader className="bg-gradient-to-r from-purple-600/10 to-indigo-600/10">
                  <CardTitle className="flex items-center gap-2 text-white">
                    <CheckCircle className="w-5 h-5 text-purple-400" />
                    Comparison Summary
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6 space-y-4">
                  <div className="bg-purple-500/10 border border-purple-500/20 rounded-lg p-4">
                    <h4 className="font-semibold text-white mb-3">Overview</h4>
                    <p className="text-slate-300 leading-relaxed">{comparisonResult.summary}</p>
                  </div>

                  {comparisonResult.recommendation && (
                    <Alert className="bg-blue-500/10 border-blue-500/30">
                      <AlertCircle className="h-4 w-4 text-blue-400" />
                      <AlertDescription className="text-blue-300">
                        <strong className="text-blue-200">💡 Recommendation:</strong> {comparisonResult.recommendation}
                      </AlertDescription>
                    </Alert>
                  )}

                  {comparisonResult.favored_document && comparisonResult.favored_document !== 'neutral' && (
                    <div className="bg-gradient-to-r from-indigo-900/30 to-purple-900/30 border border-indigo-500/30 rounded-lg p-4">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="w-5 h-5 text-emerald-400" />
                        <span className="text-white font-semibold">
                          Favored Document: 
                        </span>
                        <Badge className="bg-purple-500/30 text-purple-200 border-purple-500/50">
                          {comparisonResult.favored_document === 'document_a' ? 
                            documents.find(d => d.id === documentA)?.title : 
                            documents.find(d => d.id === documentB)?.title}
                        </Badge>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="border-blue-500/20 bg-slate-900/50 backdrop-blur-xl">
                <CardHeader className="border-b border-slate-800/50">
                  <CardTitle className="flex items-center justify-between text-white">
                    <div className="flex items-center gap-2">
                      <GitCompare className="w-5 h-5 text-purple-400" />
                      Detailed Differences
                    </div>
                    <Badge className="bg-slate-800 text-slate-300">
                      {comparisonResult.differences?.length || 0} changes found
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6">
                  {comparisonResult.differences?.length > 0 ? (
                    <div className="space-y-4">
                      {comparisonResult.differences.map((diff, idx) => (
                        <motion.div
                          key={idx}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: idx * 0.05 }}
                          className={`border-2 rounded-lg p-4 ${getChangeColor(diff.type)}`}
                        >
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex items-center gap-2">
                              {getChangeIcon(diff.type)}
                              <span className="font-semibold text-white capitalize">
                                {diff.type}
                              </span>
                            </div>
                            <Badge className={getSignificanceColor(diff.significance)} variant="outline">
                              {diff.significance}
                            </Badge>
                          </div>
                          
                          <h4 className="font-medium text-white mb-2 text-base">{diff.section}</h4>
                          <p className="text-sm text-slate-300 leading-relaxed">{diff.description}</p>
                        </motion.div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-12">
                      <CheckCircle className="w-20 h-20 text-emerald-500 mx-auto mb-4" />
                      <h3 className="text-xl font-semibold text-white mb-2">
                        Documents are Identical
                      </h3>
                      <p className="text-slate-400">No significant differences found between the two documents</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {!comparisonResult && !comparing && (
          <Card className="border-blue-500/20 bg-slate-900/50 backdrop-blur-xl">
            <CardContent className="p-12 text-center">
              <GitCompare className="w-20 h-20 text-slate-700 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-white mb-2">
                Ready to Compare
              </h3>
              <p className="text-slate-400 mb-6">
                Select two documents above and click "Compare Documents" to see detailed differences
              </p>
              <div className="flex justify-center gap-6 text-sm">
                <div className="flex items-center gap-2 bg-emerald-500/10 px-4 py-2 rounded-lg border border-emerald-500/20">
                  <PlusCircle className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-300">Additions</span>
                </div>
                <div className="flex items-center gap-2 bg-red-500/10 px-4 py-2 rounded-lg border border-red-500/20">
                  <MinusCircle className="w-4 h-4 text-red-400" />
                  <span className="text-red-300">Removals</span>
                </div>
                <div className="flex items-center gap-2 bg-orange-500/10 px-4 py-2 rounded-lg border border-orange-500/20">
                  <AlertCircle className="w-4 h-4 text-orange-400" />
                  <span className="text-orange-300">Modifications</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}