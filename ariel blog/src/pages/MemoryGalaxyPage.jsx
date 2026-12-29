import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Compass,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { entryKey, fetchPublicEntries } from '../lib/data';

const MOODS = [
  {
    key: 'all',
    label: '全部记忆',
    color: '#D9C5A2',
    glow: 'rgba(217,197,162,.28)',
    keywords: [],
  },
  {
    key: 'bright',
    label: '明亮',
    color: '#E9BD75',
    glow: 'rgba(233,189,117,.30)',
    keywords: ['开心', '快乐', '兴奋', '惊喜', '热爱', '期待', '幸福', '高兴', '成功', 'bright', 'joy'],
  },
  {
    key: 'quiet',
    label: '平静',
    color: '#A8B9A2',
    glow: 'rgba(168,185,162,.27)',
    keywords: ['平静', '日常', '生活', '散步', '治愈', '安静', '温柔', '松弛', 'quiet', 'calm'],
  },
  {
    key: 'blue',
    label: '低潮',
    color: '#91A6B8',
    glow: 'rgba(145,166,184,.28)',
    keywords: ['难过', '失落', '孤独', 'emo', '忧郁', '深夜', '遗憾', '疲惫', '焦虑', 'sad'],
  },
  {
    key: 'ember',
    label: '有棱角',
    color: '#C98768',
    glow: 'rgba(201,135,104,.28)',
    keywords: ['吐槽', '生气', '愤怒', '烦', '崩溃', '不满', '争论', '反思', 'rant'],
