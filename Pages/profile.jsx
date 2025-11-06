import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  User as UserIcon, 
  Save, 
  Target,
  TrendingUp,
  Shield,
  Briefcase,
  CheckCircle
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { motion } from "framer-motion";
import { toast } from "sonner";

export default function Profile() {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(null);
  const [formData, setFormData] = useState({
    financial_background: 'individual',
    risk_appetite: 'moderate',
    negotiation_power: 'medium',
    primary_goals: [],
    industry: ''
  });
  const [newGoal, setNewGoal] = useState('');

  useEffect(() => {
    base44.auth.me().then(userData => {
      setUser(userData);
      setFormData({
        financial_background: userData.financial_background || 'individual',
        risk_appetite: userData.risk_appetite || 'moderate',
        negotiation_power: userData.negotiation_power || 'medium',
        primary_goals: userData.primary_goals || [],
        industry: userData.industry || ''
      });
    });
  }, []);

  const updateProfileMutation = useMutation({
    mutationFn: (data) => base44.auth.updateMe(data),
    onSuccess: () => {
      queryClient.invalidateQueries();
      toast.success('Profile updated successfully!');
    },
  });

  const handleSave = () => {
    updateProfileMutation.mutate(formData);
  };

  const addGoal = () => {
    if (newGoal.trim()) {
      setFormData({
        ...formData,
        primary_goals: [...formData.primary_goals, newGoal.trim()]
      });
      setNewGoal('');
    }
  };

  const removeGoal = (index) => {
    setFormData({
      ...formData,
      primary_goals: formData.primary_goals.filter((_, i) => i !== index)
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-2 flex items-center gap-3">
            <div className="p-3 bg-blue-500/20 rounded-xl">
              <UserIcon className="w-8 h-8 text-blue-400" />
            </div>
            Personalize Your Experience
          </h1>
          <p className="text-slate-400">
            Help our AI understand your needs better for more accurate and personalized legal insights
          </p>
        </motion.div>

        <div className="grid gap-6">
          {/* Profile Information */}
          <Card className="border-blue-500/20 bg-slate-900/50 backdrop-blur-xl">
            <CardHeader className="border-b border-slate-800/50">
              <CardTitle className="text-white flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-blue-400" />
                Business Profile
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <Label htmlFor="financial_background" className="text-slate-300">Financial Background</Label>
                  <Select 
                    value={formData.financial_background} 
                    onValueChange={(value) => setFormData({...formData, financial_background: value})}
                  >
                    <SelectTrigger className="mt-2 bg-slate-800/50 border-slate-700 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-900 border-slate-700">
                      <SelectItem value="individual">Individual</SelectItem>
                      <SelectItem value="startup">Startup</SelectItem>
                      <SelectItem value="small_business">Small Business</SelectItem>
                      <SelectItem value="medium_enterprise">Medium Enterprise</SelectItem>
                      <SelectItem value="large_corporation">Large Corporation</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-slate-500 mt-1">Helps tailor financial advice</p>
                </div>

                <div>
                  <Label htmlFor="industry" className="text-slate-300">Industry</Label>
                  <Input
                    id="industry"
                    placeholder="e.g., Technology, Healthcare, Finance"
                    value={formData.industry}
                    onChange={(e) => setFormData({...formData, industry: e.target.value})}
                    className="mt-2 bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-500"
                  />
                  <p className="text-xs text-slate-500 mt-1">Industry-specific insights</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Risk & Negotiation Profile */}
          <Card className="border-blue-500/20 bg-slate-900/50 backdrop-blur-xl">
            <CardHeader className="border-b border-slate-800/50">
              <CardTitle className="text-white flex items-center gap-2">
                <Shield className="w-5 h-5 text-indigo-400" />
                Risk & Negotiation Profile
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <Label htmlFor="risk_appetite" className="text-slate-300">Risk Appetite</Label>
                  <Select 
                    value={formData.risk_appetite} 
                    onValueChange={(value) => setFormData({...formData, risk_appetite: value})}
                  >
                    <SelectTrigger className="mt-2 bg-slate-800/50 border-slate-700 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-900 border-slate-700">
                      <SelectItem value="conservative">Conservative - Minimize all risks</SelectItem>
                      <SelectItem value="moderate">Moderate - Balance risk and reward</SelectItem>
                      <SelectItem value="aggressive">Aggressive - Accept higher risks</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-slate-500 mt-1">Affects risk assessment priorities</p>
                </div>

                <div>
                  <Label htmlFor="negotiation_power" className="text-slate-300">Negotiation Power</Label>
                  <Select 
                    value={formData.negotiation_power} 
                    onValueChange={(value) => setFormData({...formData, negotiation_power: value})}
                  >
                    <SelectTrigger className="mt-2 bg-slate-800/50 border-slate-700 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-900 border-slate-700">
                      <SelectItem value="low">Low - Limited leverage</SelectItem>
                      <SelectItem value="medium">Medium - Equal footing</SelectItem>
                      <SelectItem value="high">High - Strong position</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-slate-500 mt-1">Influences negotiation strategies</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Goals */}
          <Card className="border-blue-500/20 bg-slate-900/50 backdrop-blur-xl">
            <CardHeader className="border-b border-slate-800/50">
              <CardTitle className="text-white flex items-center gap-2">
                <Target className="w-5 h-5 text-emerald-400" />
                Your Legal Goals
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="flex gap-2">
                <Input
                  placeholder="Add a goal (e.g., Minimize liability, Protect IP)"
                  value={newGoal}
                  onChange={(e) => setNewGoal(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && addGoal()}
                  className="bg-slate-800/50 border-slate-700 text-white placeholder:text-slate-500"
                />
                <Button 
                  onClick={addGoal}
                  className="bg-blue-600 hover:bg-blue-500"
                >
                  Add
                </Button>
              </div>

              <div className="flex flex-wrap gap-2">
                {formData.primary_goals.length > 0 ? (
                  formData.primary_goals.map((goal, index) => (
                    <Badge
                      key={index}
                      className="bg-blue-500/20 text-blue-300 border-blue-500/30 px-3 py-1.5 cursor-pointer hover:bg-red-500/20 hover:text-red-300 hover:border-red-500/30 transition-colors"
                      onClick={() => removeGoal(index)}
                    >
                      {goal}
                      <span className="ml-2">×</span>
                    </Badge>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No goals added yet. Add goals to get personalized recommendations.</p>
                )}
              </div>
              <p className="text-xs text-slate-500">Click on a goal to remove it</p>
            </CardContent>
          </Card>

          {/* Info Card */}
          <Card className="border-blue-500/30 bg-gradient-to-br from-blue-600/20 to-indigo-600/20 backdrop-blur-xl">
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                <div className="p-2 bg-blue-500/20 rounded-lg">
                  <TrendingUp className="w-5 h-5 text-blue-400" />
                </div>
                <div>
                  <h3 className="font-semibold text-white mb-2">How This Helps</h3>
                  <p className="text-sm text-slate-300 mb-3">
                    Your profile enables our AI to provide personalized insights tailored to your:
                  </p>
                  <ul className="space-y-2 text-sm text-slate-400">
                    <li className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 text-blue-400 mt-0.5 flex-shrink-0" />
                      <span>Financial situation and business size</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 text-blue-400 mt-0.5 flex-shrink-0" />
                      <span>Risk tolerance and negotiation leverage</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 text-blue-400 mt-0.5 flex-shrink-0" />
                      <span>Industry-specific requirements</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle className="w-4 h-4 text-blue-400 mt-0.5 flex-shrink-0" />
                      <span>Your specific legal objectives</span>
                    </li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Save Button */}
          <Button
            onClick={handleSave}
            disabled={updateProfileMutation.isPending}
            size="lg"
            className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-semibold shadow-lg shadow-blue-500/20"
          >
            {updateProfileMutation.isPending ? (
              'Saving...'
            ) : (
              <>
                <Save className="w-5 h-5 mr-2" />
                Save Profile
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}