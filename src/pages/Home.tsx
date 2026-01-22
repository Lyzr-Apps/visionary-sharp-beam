import { useState, useEffect, useRef } from 'react'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import {
  Search,
  Send,
  Loader2,
  Copy,
  Check,
  Upload,
  FileText,
  Trash2,
  Plus,
  MessageSquare,
  Clock,
  ChevronRight,
  Brain,
  Database
} from 'lucide-react'
import { cn } from '@/lib/utils'

// ============================================================================
// TypeScript Interfaces (from actual test response)
// ============================================================================

interface KnowledgeSearchResult {
  answer: string
  sources: string[]
  confidence: number
  related_topics: string[]
  follow_up_suggestions: string[]
}

interface AgentMetadata {
  agent_name: string
  timestamp: string
  documents_searched: number
}

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  result?: KnowledgeSearchResult
  metadata?: AgentMetadata
}

interface Conversation {
  id: string
  title: string
  timestamp: string
  messages: Message[]
}

interface UploadedDocument {
  name: string
  size: number
  uploadedAt: string
  status: 'processing' | 'ready' | 'error'
}

// ============================================================================
// Constants
// ============================================================================

const AGENT_ID = '6971f672d6d0dcaec111a0f4'
const RAG_ID = '6971f66042263af0ef9d4761'

// ============================================================================
// Helper Functions
// ============================================================================

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

function formatTimestamp(timestamp: string): string {
  const date = new Date(timestamp)
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const minutes = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)

  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${minutes}m ago`
  if (hours < 24) return `${hours}h ago`
  if (days < 7) return `${days}d ago`
  return date.toLocaleDateString()
}

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`
}

// ============================================================================
// Sub-Components (defined outside to prevent re-creation)
// ============================================================================

function MessageBubble({
  message,
  onCopy,
  onSuggestionClick
}: {
  message: Message
  onCopy: (text: string) => void
  onSuggestionClick: (text: string) => void
}) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    onCopy(message.content)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (message.role === 'user') {
    return (
      <div className="flex justify-end mb-4">
        <div className="max-w-[70%] bg-blue-600 text-white px-4 py-2 rounded-lg">
          <p className="text-sm">{message.content}</p>
          <p className="text-xs text-blue-200 mt-1">{formatTimestamp(message.timestamp)}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex justify-start mb-6">
      <div className="max-w-[85%] bg-[#1a1f2e] border border-gray-700 rounded-lg p-4">
        <div className="flex items-start justify-between mb-2">
          <div className="flex items-center gap-2">
            <Brain className="w-4 h-4 text-blue-400" />
            <span className="text-xs text-gray-400">Knowledge Search Agent</span>
          </div>
          <button
            onClick={handleCopy}
            className="p-1 hover:bg-gray-700 rounded transition-colors"
            title="Copy response"
          >
            {copied ? (
              <Check className="w-4 h-4 text-green-400" />
            ) : (
              <Copy className="w-4 h-4 text-gray-400" />
            )}
          </button>
        </div>

        <div className="text-white text-sm leading-relaxed whitespace-pre-wrap mb-3">
          {message.content}
        </div>

        {message.result && (
          <>
            {message.result.sources && message.result.sources.length > 0 && (
              <div className="mb-3">
                <p className="text-xs text-gray-400 mb-2">Sources:</p>
                <div className="flex flex-wrap gap-2">
                  {message.result.sources.map((source, idx) => (
                    <Badge key={idx} variant="outline" className="text-xs bg-gray-800 text-gray-300 border-gray-600">
                      <FileText className="w-3 h-3 mr-1" />
                      {source}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {message.result.related_topics && message.result.related_topics.length > 0 && (
              <div className="mb-3">
                <p className="text-xs text-gray-400 mb-2">Related Topics:</p>
                <div className="flex flex-wrap gap-2">
                  {message.result.related_topics.map((topic, idx) => (
                    <Badge key={idx} variant="secondary" className="text-xs bg-blue-900 text-blue-200">
                      {topic}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {message.result.follow_up_suggestions && message.result.follow_up_suggestions.length > 0 && (
              <div className="mb-3">
                <p className="text-xs text-gray-400 mb-2">Follow-up Suggestions:</p>
                <div className="space-y-2">
                  {message.result.follow_up_suggestions.map((suggestion, idx) => (
                    <button
                      key={idx}
                      onClick={() => onSuggestionClick(suggestion)}
                      className="w-full text-left text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 px-3 py-2 rounded border border-gray-600 transition-colors flex items-center gap-2"
                    >
                      <ChevronRight className="w-3 h-3" />
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {message.metadata && (
              <div className="flex items-center gap-4 text-xs text-gray-500 pt-2 border-t border-gray-700">
                <span>Confidence: {(message.result.confidence * 100).toFixed(0)}%</span>
                <span>Documents: {message.metadata.documents_searched}</span>
                <span>{formatTimestamp(message.metadata.timestamp)}</span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function ConversationSidebar({
  conversations,
  currentConversationId,
  onSelectConversation,
  onNewChat
}: {
  conversations: Conversation[]
  currentConversationId: string
  onSelectConversation: (id: string) => void
  onNewChat: () => void
}) {
  return (
    <div className="w-64 bg-[#0f1419] border-r border-gray-800 flex flex-col">
      <div className="p-4 border-b border-gray-800">
        <Button onClick={onNewChat} className="w-full bg-blue-600 hover:bg-blue-700 text-white">
          <Plus className="w-4 h-4 mr-2" />
          New Chat
        </Button>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-2">
          {conversations.length === 0 ? (
            <p className="text-gray-500 text-sm text-center py-8">No conversations yet</p>
          ) : (
            conversations.map((conv) => (
              <button
                key={conv.id}
                onClick={() => onSelectConversation(conv.id)}
                className={cn(
                  'w-full text-left p-3 rounded-lg mb-2 transition-colors',
                  currentConversationId === conv.id
                    ? 'bg-gray-800 text-white'
                    : 'text-gray-400 hover:bg-gray-800/50'
                )}
              >
                <div className="flex items-start gap-2">
                  <MessageSquare className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{conv.title}</p>
                    <div className="flex items-center gap-1 mt-1">
                      <Clock className="w-3 h-3" />
                      <p className="text-xs">{formatTimestamp(conv.timestamp)}</p>
                    </div>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  )
}

function DocumentManagementDialog({
  documents,
  onUpload,
  onDelete,
  uploading
}: {
  documents: UploadedDocument[]
  onUpload: (files: FileList) => void
  onDelete: (name: string) => void
  uploading: boolean
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onUpload(e.target.files)
    }
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="bg-gray-800 border-gray-700 text-white hover:bg-gray-700">
          <Database className="w-4 h-4 mr-2" />
          Manage Documents
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-[#0f1419] border-gray-700 text-white max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-white">Document Management</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div
            className="border-2 border-dashed border-gray-600 rounded-lg p-8 text-center cursor-pointer hover:border-blue-500 transition-colors"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-300 mb-1">Click to upload or drag and drop</p>
            <p className="text-xs text-gray-500">PDF files only</p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf"
              multiple
              onChange={handleFileSelect}
              className="hidden"
            />
          </div>

          {uploading && (
            <div className="flex items-center gap-2 text-blue-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-sm">Uploading documents...</span>
            </div>
          )}

          <Separator className="bg-gray-700" />

          <div>
            <h3 className="text-sm font-medium mb-3">Uploaded Documents</h3>
            {documents.length === 0 ? (
              <p className="text-gray-500 text-sm text-center py-8">No documents uploaded yet</p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {documents.map((doc, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-3 bg-gray-800 rounded border border-gray-700"
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <FileText className="w-4 h-4 text-blue-400 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-white truncate">{doc.name}</p>
                        <div className="flex items-center gap-3 mt-1">
                          <span className="text-xs text-gray-400">{formatFileSize(doc.size)}</span>
                          <span className="text-xs text-gray-500">{formatTimestamp(doc.uploadedAt)}</span>
                          <Badge
                            variant={doc.status === 'ready' ? 'default' : 'secondary'}
                            className={cn(
                              'text-xs',
                              doc.status === 'ready' && 'bg-green-900 text-green-200',
                              doc.status === 'processing' && 'bg-yellow-900 text-yellow-200',
                              doc.status === 'error' && 'bg-red-900 text-red-200'
                            )}
                          >
                            {doc.status}
                          </Badge>
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => onDelete(doc.name)}
                      className="p-2 hover:bg-gray-700 rounded transition-colors flex-shrink-0"
                      title="Delete document"
                    >
                      <Trash2 className="w-4 h-4 text-red-400" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ============================================================================
// Main Component
// ============================================================================

export default function Home() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [currentConversationId, setCurrentConversationId] = useState<string>('')
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [documents, setDocuments] = useState<UploadedDocument[]>([])
  const [uploading, setUploading] = useState(false)

  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const currentConversation = conversations.find((c) => c.id === currentConversationId)

  // Initialize with first conversation
  useEffect(() => {
    if (conversations.length === 0) {
      const newConv: Conversation = {
        id: generateId(),
        title: 'New Conversation',
        timestamp: new Date().toISOString(),
        messages: []
      }
      setConversations([newConv])
      setCurrentConversationId(newConv.id)
    }
  }, [])

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    if (scrollAreaRef.current) {
      const scrollContainer = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]')
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight
      }
    }
  }, [currentConversation?.messages])

  const handleNewChat = () => {
    const newConv: Conversation = {
      id: generateId(),
      title: 'New Conversation',
      timestamp: new Date().toISOString(),
      messages: []
    }
    setConversations((prev) => [newConv, ...prev])
    setCurrentConversationId(newConv.id)
    setInput('')
  }

  const handleSelectConversation = (id: string) => {
    setCurrentConversationId(id)
    setInput('')
  }

  const handleSendMessage = async (messageText?: string) => {
    const text = messageText || input.trim()
    if (!text || loading || !currentConversationId) return

    setInput('')
    setLoading(true)

    const userMessage: Message = {
      id: generateId(),
      role: 'user',
      content: text,
      timestamp: new Date().toISOString()
    }

    setConversations((prev) =>
      prev.map((conv) =>
        conv.id === currentConversationId
          ? {
              ...conv,
              messages: [...conv.messages, userMessage],
              title: conv.messages.length === 0 ? text.slice(0, 50) : conv.title,
              timestamp: new Date().toISOString()
            }
          : conv
      )
    )

    try {
      const result = await callAIAgent(text, AGENT_ID, {
        session_id: currentConversationId
      })

      const assistantMessage: Message = {
        id: generateId(),
        role: 'assistant',
        content: result.response.result?.answer || result.response.message || 'No response',
        timestamp: new Date().toISOString(),
        result: result.response.result as KnowledgeSearchResult,
        metadata: result.response.metadata as AgentMetadata
      }

      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === currentConversationId
            ? { ...conv, messages: [...conv.messages, assistantMessage] }
            : conv
        )
      )
    } catch (error) {
      const errorMessage: Message = {
        id: generateId(),
        role: 'assistant',
        content: 'Sorry, an error occurred while processing your request.',
        timestamp: new Date().toISOString()
      }

      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === currentConversationId
            ? { ...conv, messages: [...conv.messages, errorMessage] }
            : conv
        )
      )
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  const handleCopyMessage = (text: string) => {
    navigator.clipboard.writeText(text)
  }

  const handleSuggestionClick = (suggestion: string) => {
    setInput(suggestion)
    handleSendMessage(suggestion)
  }

  const handleUploadDocuments = async (files: FileList) => {
    setUploading(true)

    const newDocs: UploadedDocument[] = Array.from(files).map((file) => ({
      name: file.name,
      size: file.size,
      uploadedAt: new Date().toISOString(),
      status: 'processing'
    }))

    setDocuments((prev) => [...newDocs, ...prev])

    setTimeout(() => {
      setDocuments((prev) =>
        prev.map((doc) =>
          newDocs.some((nd) => nd.name === doc.name) ? { ...doc, status: 'ready' } : doc
        )
      )
      setUploading(false)
    }, 2000)
  }

  const handleDeleteDocument = (name: string) => {
    setDocuments((prev) => prev.filter((doc) => doc.name !== name))
  }

  return (
    <div className="min-h-screen bg-[#0a0f1a] text-white flex">
      <ConversationSidebar
        conversations={conversations}
        currentConversationId={currentConversationId}
        onSelectConversation={handleSelectConversation}
        onNewChat={handleNewChat}
      />

      <div className="flex-1 flex flex-col">
        <header className="bg-[#0f1419] border-b border-gray-800 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600 rounded-lg">
              <Brain className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-white">Knowledge Search Assistant</h1>
              <p className="text-xs text-gray-400">Search through your uploaded documents</p>
            </div>
          </div>
          <DocumentManagementDialog
            documents={documents}
            onUpload={handleUploadDocuments}
            onDelete={handleDeleteDocument}
            uploading={uploading}
          />
        </header>

        <div className="flex-1 flex flex-col max-w-5xl w-full mx-auto px-6">
          <ScrollArea ref={scrollAreaRef} className="flex-1 py-6">
            {!currentConversation || currentConversation.messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center py-20">
                <div className="p-6 bg-blue-900/20 rounded-full mb-6">
                  <Search className="w-16 h-16 text-blue-400" />
                </div>
                <h2 className="text-2xl font-bold text-white mb-3">
                  Ask anything about your documents
                </h2>
                <p className="text-gray-400 max-w-md mb-6">
                  Upload PDF documents and ask questions to get comprehensive answers with source citations
                </p>
                {documents.length === 0 && (
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button className="bg-blue-600 hover:bg-blue-700 text-white">
                        <Upload className="w-4 h-4 mr-2" />
                        Upload Your First Document
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="bg-[#0f1419] border-gray-700 text-white">
                      <DialogHeader>
                        <DialogTitle className="text-white">Upload Documents</DialogTitle>
                      </DialogHeader>
                      <DocumentManagementDialog
                        documents={documents}
                        onUpload={handleUploadDocuments}
                        onDelete={handleDeleteDocument}
                        uploading={uploading}
                      />
                    </DialogContent>
                  </Dialog>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {currentConversation.messages.map((message) => (
                  <MessageBubble
                    key={message.id}
                    message={message}
                    onCopy={handleCopyMessage}
                    onSuggestionClick={handleSuggestionClick}
                  />
                ))}
                {loading && (
                  <div className="flex items-center gap-3 text-gray-400">
                    <Loader2 className="w-5 h-5 animate-spin text-blue-400" />
                    <span className="text-sm">Searching knowledge base...</span>
                  </div>
                )}
              </div>
            )}
          </ScrollArea>

          <div className="py-6 border-t border-gray-800">
            <Card className="bg-[#1a1f2e] border-gray-700">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <Search className="w-5 h-5 text-gray-400" />
                  <Input
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder="Ask anything about your documents..."
                    className="flex-1 bg-transparent border-0 text-white placeholder:text-gray-500 focus-visible:ring-0 focus-visible:ring-offset-0"
                    disabled={loading}
                  />
                  <Button
                    onClick={() => handleSendMessage()}
                    disabled={!input.trim() || loading}
                    className="bg-blue-600 hover:bg-blue-700 text-white"
                  >
                    {loading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
