
import React, { useState, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { 
  Upload as UploadIcon, 
  FileText, 
  AlertCircle, 
  CheckCircle, 
  Shield,
  ArrowRight,
  X,
  Loader2
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { motion, AnimatePresence } from "framer-motion";

// Anonymization utilities
const generateToken = (type, index) => {
  const tokens = {
    name: 'PERSON',
    email: 'EMAIL',
    phone: 'PHONE',
    address: 'ADDRESS',
    ssn: 'SSN',
    date: 'DATE',
    money: 'AMOUNT',
    company: 'COMPANY'
  };
  return `[${tokens[type]}_${index}]`;
};

const anonymizeText = (text) => {
  if (!text) return { anonymized: '', map: {} };
  
  let anonymized = text;
  const map = {};
  let counters = {
    name: 0,
    email: 0,
    phone: 0,
    address: 0,
    ssn: 0,
    date: 0,
    money: 0,
    company: 0
  };

  const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g;
  anonymized = anonymized.replace(emailRegex, (match) => {
    const token = generateToken('email', ++counters.email);
    map[token] = match;
    return token;
  });

  const phoneRegex = /(\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g;
  anonymized = anonymized.replace(phoneRegex, (match) => {
    const token = generateToken('phone', ++counters.phone);
    map[token] = match;
    return token;
  });

  const ssnRegex = /\b\d{3}-\d{2}-\d{4}\b/g;
  anonymized = anonymized.replace(ssnRegex, (match) => {
    const token = generateToken('ssn', ++counters.ssn);
    map[token] = match;
    return token;
  });

  const moneyRegex = /\$[\d,]+(?:\.\d{2})?/g;
  anonymized = anonymized.replace(moneyRegex, (match) => {
    const token = generateToken('money', ++counters.money);
    map[token] = match;
    return token;
  });

  const dateRegex = /\b(?:\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\w+\s+\d{1,2},?\s+\d{4})\b/g;
  anonymized = anonymized.replace(dateRegex, (match) => {
    const token = generateToken('date', ++counters.date);
    map[token] = match;
    return token;
  });

  const titleNameRegex = /\b(?:Mr\.|Ms\.|Mrs\.|Dr\.|Prof\.)\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+)*/g;
  anonymized = anonymized.replace(titleNameRegex, (match) => {
    const token = generateToken('name', ++counters.name);
    map[token] = match;
    return token;
  });

  const addressRegex = /\b\d+\s+[\w\s]+(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Court|Ct|Way)\b/gi;
  anonymized = anonymized.replace(addressRegex, (match) => {
    const token = generateToken('address', ++counters.address);
    map[token] = match;
    return token;
  });

  return { anonymized, map };
};

const validateAnonymization = (text) => {
  const checks = {
    hasEmail: /@/.test(text),
    hasPhone: /\d{3}[-.\s]?\d{3}[-.\s]?\d{4}/.test(text),
    hasSSN: /\d{3}-\d{2}-\d{4}/.test(text),
    hasMoney: /\$\d+/.test(text)
  };

  const failed = Object.keys(checks).filter(key => checks[key]);
  
  return {
    isValid: failed.length === 0,
    failed,
    message: failed.length > 0 
      ? `Potential sensitive data detected: ${failed.join(', ')}` 
      : 'Anonymization successful'
  };
};

export default function Upload() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);
  
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [documentType, setDocumentType] = useState('contract');
  const [file, setFile] = useState(null);
  const [fileUrl, setFileUrl] = useState(null); // Added fileUrl state
  const [dragActive, setDragActive] = useState(false);
  const [anonymizationResult, setAnonymizationResult] = useState(null);
  const [showPreview, setShowPreview] = useState(false);
  const [uploadMode, setUploadMode] = useState('file');
  const [extracting, setExtracting] = useState(false);

  const createDocMutation = useMutation({
    mutationFn: (docData) => base44.entities.Document.create(docData),
    onSuccess: (doc) => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      navigate(createPageUrl("Analyze") + `?doc=${doc.id}`);
    },
    onError: (error) => { // Added onError handler
      console.error('Document creation error:', error);
      alert('Failed to create document. Please try again.');
    }
  });

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      await handleFileSelect(droppedFile);
    }
  };

  const handleFileSelect = async (selectedFile) => {
    if (!selectedFile) return;

    const fileName = selectedFile.name.toLowerCase();
    
    setFile(selectedFile);
    setTitle(selectedFile.name);
    setUploadMode('file');
    setExtracting(true);
    setFileUrl(null); // Reset fileUrl on new selection

    try {
      if (fileName.endsWith('.pdf') || fileName.endsWith('.doc') || fileName.endsWith('.docx')) {
        const uploadResult = await base44.integrations.Core.UploadFile({ file: selectedFile });
        setFileUrl(uploadResult.file_url); // Set fileUrl after upload
        
        const extractResult = await base44.integrations.Core.ExtractDataFromUploadedFile({
          file_url: uploadResult.file_url,
          json_schema: {
            type: "object",
            properties: {
              full_text: { type: "string", description: "Complete text content of the document" }
            }
          }
        });

        if (extractResult.status === 'success' && extractResult.output?.full_text) {
          setContent(extractResult.output.full_text);
        } else {
          alert('Failed to extract text from document. Please try pasting the text manually.');
          setContent('');
          // fileUrl is already set from the uploadResult
        }
      } else {
        // For plain text files, read directly
        const reader = new FileReader();
        reader.onload = async (e) => { // Made onload async to await file upload
          const text = e.target.result;
          setContent(text);
          
          try {
            const uploadResult = await base44.integrations.Core.UploadFile({ file: selectedFile });
            setFileUrl(uploadResult.file_url); // Set fileUrl for text files as well
          } catch (err) {
            console.error('File upload error for text file:', err);
            // Optionally alert user that file couldn't be uploaded
          }
        };
        reader.readAsText(selectedFile);
      }
    } catch (error) {
      console.error('Error processing file:', error);
      alert('Error processing file. You can paste the text manually instead.');
      setContent('');
    } finally {
      setExtracting(false);
    }
  };

  const handleAnonymize = () => {
    if (!content) return;

    const result = anonymizeText(content);
    const validation = validateAnonymization(result.anonymized);
    
    setAnonymizationResult({ ...result, validation });
    setShowPreview(true);
  };

  const handleSubmit = async () => {
    if (!title || !content) {
      alert('Please provide a title and content');
      return;
    }

    try {
      const anonymized = anonymizationResult || anonymizeText(content);

      const docData = {
        title,
        original_content: content,
        anonymized_content: anonymized.anonymized,
        document_type: documentType,
        file_url: fileUrl || null, // Use the fileUrl state
        anonymization_map: anonymized.map
      };

      await createDocMutation.mutateAsync(docData); // Use mutateAsync for awaitable mutation
    } catch (error) {
      console.error('Submit error:', error);
      alert('Failed to upload document. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 p-4 md:p-8">
      <div className="max-w-5xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-2">
            Upload Legal Document
          </h1>
          <p className="text-slate-400">
            Your document will be automatically anonymized before personalized AI analysis
          </p>
        </motion.div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <Card className="border-blue-500/20 bg-slate-900/50 backdrop-blur-xl">
                <CardHeader className="border-b border-slate-800/50">
                  <CardTitle className="flex items-center gap-2 text-white">
                    <UploadIcon className="w-5 h-5 text-blue-400" />
                    Document Upload
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-6 space-y-6">
                  {/* Upload Mode Toggle */}
                  <div className="flex gap-2 p-1 bg-slate-800/50 rounded-lg">
                    <button
                      onClick={() => {
                        setUploadMode('file');
                        setContent('');
                        setFile(null);
                        setFileUrl(null); // Reset fileUrl
                      }}
                      disabled={extracting}
                      className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-all ${
                        uploadMode === 'file'
                          ? 'bg-blue-600 text-white shadow-lg'
                          : 'text-slate-400 hover:text-white'
                      } ${extracting ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      📁 Upload File
                    </button>
                    <button
                      onClick={() => {
                        setUploadMode('text');
                        setFile(null);
                        setFileUrl(null); // Reset fileUrl
                      }}
                      disabled={extracting}
                      className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-all ${
                        uploadMode === 'text'
                          ? 'bg-blue-600 text-white shadow-lg'
                          : 'text-slate-400 hover:text-white'
                      } ${extracting ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      ✍️ Paste Text
                    </button>
                  </div>

                  {uploadMode === 'file' ? (
                    <div
                      onDragEnter={handleDrag}
                      onDragLeave={handleDrag}
                      onDragOver={handleDrag}
                      onDrop={handleDrop}
                      className={`border-2 border-dashed rounded-xl p-8 transition-all duration-200 ${
                        dragActive 
                          ? 'border-blue-500 bg-blue-500/10' 
                          : 'border-slate-700 hover:border-slate-600'
                      } ${extracting ? 'opacity-50 pointer-events-none' : ''}`}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".txt,.pdf,.doc,.docx"
                        onChange={(e) => handleFileSelect(e.target.files[0])}
                        disabled={extracting}
                        className="hidden"
                      />
                      <div className="text-center">
                        {extracting ? (
                          <>
                            <Loader2 className="w-16 h-16 text-blue-400 mx-auto mb-4 animate-spin" />
                            <h3 className="text-lg font-semibold text-white mb-2">
                              Extracting text from document...
                            </h3>
                            <p className="text-sm text-slate-500">
                              This may take a moment for PDF files
                            </p>
                          </>
                        ) : (
                          <>
                            <FileText className="w-16 h-16 text-slate-600 mx-auto mb-4" />
                            <h3 className="text-lg font-semibold text-white mb-2">
                              Drag & drop your document
                            </h3>
                            <p className="text-sm text-slate-500 mb-4">
                              or click to browse your files
                            </p>
                            <Button
                              variant="outline"
                              onClick={() => fileInputRef.current?.click()}
                              className="border-blue-500/30 text-blue-300 hover:bg-blue-500/10"
                            >
                              Browse Files
                            </Button>
                            <p className="text-xs text-slate-600 mt-4">
                              Supports: TXT, PDF, DOC, DOCX
                            </p>
                          </>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div>
                      <Label htmlFor="content" className="text-slate-300">Paste Your Document Text</Label>
                      <Textarea
                        id="content"
                        placeholder="Paste your legal document text here..."
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        className="mt-2 min-h-[300px] font-mono text-sm bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-500"
                      />
                    </div>
                  )}

                  {file && uploadMode === 'file' && !extracting && (
                    <Alert className="bg-emerald-500/10 border-emerald-500/30">
                      <CheckCircle className="h-4 w-4 text-emerald-400" />
                      <AlertDescription className="text-emerald-300">
                        File loaded: {file.name} {content ? `(${content.length} characters extracted)` : ''}
                      </AlertDescription>
                    </Alert>
                  )}

                  {content && uploadMode === 'file' && (
                    <div>
                      <Label className="text-slate-300">Extracted Text Preview</Label>
                      <Textarea
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        className="mt-2 min-h-[200px] font-mono text-sm bg-slate-800/50 border-slate-700 text-white"
                        placeholder="Extracted text will appear here..."
                      />
                      <p className="text-xs text-slate-500 mt-1">You can edit the extracted text if needed</p>
                    </div>
                  )}

                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="title" className="text-slate-300">Document Title</Label>
                      <Input
                        id="title"
                        placeholder="e.g., Service Agreement 2024"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        className="mt-1 bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-500"
                      />
                    </div>

                    <div>
                      <Label htmlFor="type" className="text-slate-300">Document Type</Label>
                      <Select value={documentType} onValueChange={setDocumentType}>
                        <SelectTrigger className="mt-1 bg-slate-800/50 border-slate-700 text-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-slate-900 border-slate-700">
                          <SelectItem value="contract">Contract</SelectItem>
                          <SelectItem value="agreement">Agreement</SelectItem>
                          <SelectItem value="policy">Policy</SelectItem>
                          <SelectItem value="terms">Terms & Conditions</SelectItem>
                          <SelectItem value="nda">NDA</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <Button
                      onClick={handleAnonymize}
                      variant="outline"
                      disabled={!content || extracting}
                      className="flex-1 border-blue-500/30 text-blue-300 hover:bg-blue-500/10"
                    >
                      <Shield className="w-4 h-4 mr-2" />
                      Preview Anonymization
                    </Button>
                    <Button
                      onClick={handleSubmit}
                      disabled={!title || !content || createDocMutation.isPending || extracting}
                      className="flex-1 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500"
                    >
                      {createDocMutation.isPending ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Uploading...
                        </>
                      ) : (
                        <>
                          Get AI Analysis
                          <ArrowRight className="w-4 h-4 ml-2" />
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </div>

          <div className="space-y-6">
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
            >
              <Card className="border-blue-500/20 bg-gradient-to-br from-blue-600/20 to-indigo-600/20 backdrop-blur-xl">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-white">
                    <Shield className="w-5 h-5 text-blue-300" />
                    Privacy Protection
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-blue-200 mb-4">
                    Your documents are automatically anonymized before analysis:
                  </p>
                  <ul className="space-y-2 text-sm text-blue-200">
                    <li className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-blue-300" />
                      <span>Names and personal identifiers removed</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-blue-300" />
                      <span>Email addresses and phone numbers masked</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-blue-300" />
                      <span>Financial information protected</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-blue-300" />
                      <span>Addresses and dates anonymized</span>
                    </li>
                  </ul>
                </CardContent>
              </Card>
            </motion.div>

            <AnimatePresence>
              {showPreview && anonymizationResult && (
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                >
                  <Card className="border-blue-500/20 bg-slate-900/50 backdrop-blur-xl">
                    <CardHeader className="border-b border-slate-800/50">
                      <div className="flex items-center justify-between">
                        <CardTitle className="flex items-center gap-2 text-base text-white">
                          <Shield className="w-4 h-4 text-emerald-400" />
                          Anonymization Preview
                        </CardTitle>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowPreview(false)}
                          className="text-slate-400 hover:text-white"
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="p-4">
                      <Alert className={anonymizationResult.validation.isValid ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-orange-500/10 border-orange-500/30'}>
                        {anonymizationResult.validation.isValid ? (
                          <CheckCircle className="h-4 w-4 text-emerald-400" />
                        ) : (
                          <AlertCircle className="h-4 w-4 text-orange-400" />
                        )}
                        <AlertDescription className={anonymizationResult.validation.isValid ? 'text-emerald-300' : 'text-orange-300'}>
                          {anonymizationResult.validation.message}
                        </AlertDescription>
                      </Alert>

                      <div className="mt-4">
                        <p className="text-xs font-semibold text-slate-400 mb-2">
                          Anonymized Tokens:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {Object.keys(anonymizationResult.map).length > 0 ? (
                            Object.keys(anonymizationResult.map).map((token) => (
                              <Badge key={token} variant="outline" className="text-xs border-blue-500/30 text-blue-300">
                                {token}
                              </Badge>
                            ))
                          ) : (
                            <p className="text-xs text-slate-500">No sensitive data detected</p>
                          )}
                        </div>
                      </div>

                      <div className="mt-4">
                        <p className="text-xs font-semibold text-slate-400 mb-2">
                          Preview (first 200 chars):
                        </p>
                        <div className="bg-slate-800/50 rounded-lg p-3 text-xs font-mono text-slate-400">
                          {anonymizationResult.anonymized.substring(0, 200)}...
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
