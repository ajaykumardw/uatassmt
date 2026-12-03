'use client'

// React Imports
import { useEffect, useState } from 'react'

// MUI Imports
import Grid from '@mui/material/Grid'
import Dialog from '@mui/material/Dialog'
import Button from '@mui/material/Button'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import MenuItem from '@mui/material/MenuItem'

import { Checkbox, CircularProgress, FormControl, FormControlLabel, FormHelperText, Typography } from '@mui/material'

// Component Imports
import { toast } from 'react-toastify'

import { Controller, useForm, useWatch } from 'react-hook-form'

import type { SubmitHandler } from 'react-hook-form'

import { valibotResolver } from '@hookform/resolvers/valibot'

import { object, string, trim, minLength, optional, check, pipe, boolean } from "valibot"

import type { InferInput } from 'valibot'

import type { questions } from '@prisma/client'

import DialogCloseButton from '@components/dialogs/DialogCloseButton'
import CustomTextField from '@core/components/mui/TextField'


import type { SSCType } from '@/types/sectorskills/sscType'

import type { QPType } from '@/types/qualification-pack/qpType'

import { removeDuplicates } from '@/utils/removeDuplicates'

import TheoryQuestionListTable from '@/views/agency/exam-sets/list/TheoryQuestionsListTable'

import AutoExamSetPreviewTable from '@/views/agency/exam-sets/list/AutoExamSetPreviewTable'

import type { AutoExamSetQuestion, AutoExamSetResult } from '@/libs/autoExamSet'

type AddQPDialogData = InferInput<typeof schema> & {
  selectedQuestions?: number[]
}

type AddQPDialogProps = {
  open: boolean
  examSetId?: number
  handleClose: () => void
  data?: AddQPDialogData
  updateExamSetsList: () => void
}

const initialData: AddQPDialogData = {
  sscId: '',
  qpId: '',
  setName: '',
  mode: '',
  totalQuestions: '',
  status: '',
  examDuration: '',
  qbConsultation: 'None',
  easy: '0',
  medium: '0',
  hard: '0',
  questionRandom: false,
  optionRandom: false,
}


const schema = object(
  {
    sscId: pipe(string(), trim() , minLength(1, 'This field is required')),
    qpId: pipe(string(), trim() , minLength(1, 'This field is required')),
    setName: pipe(string(), trim() , minLength(1, 'This field is required') , minLength(3, 'Question name must be at least 3 characters long')),
    mode: pipe(string(), trim(), minLength(1, 'This field is required.')),

    // totalQuestions: pipe(string(), trim(), minLength(1, 'This field is required.'), check((value) => !value || /^(?:[1-9]|[1-4]\d|50)$/.test(value), 'Total Questions must be between 1 and 50 and must be a number.') ),

    totalQuestions: pipe(
      string(),
      trim(),
      minLength(1, 'This field is required.'),
      check(
        (value) => {
          const num = Number(value);

          return Number.isInteger(num) && num > 0;
        },
        'Total Questions must be a valid whole number greater than 0.'
      )
    ),
    status: pipe(string(), trim(), minLength(1, 'This field is required.')),
    qbConsultation: optional(pipe(string(), trim())),
    examDuration: pipe( string(), trim(), minLength(1, 'This field is required.'),
      check((value) => {
        const num = Number(value);

        return Number.isInteger(num) && num >= 1 && num <= 300;
      }, 'Exam duration must be between 1 and 300 minutes.' )
    ),
    easy: pipe(string(), trim(), minLength(1, 'This field is required.'), check((value) => !value || /^(?:0|[1-9]|[1-4]\d|50)(\.\d+)?$/.test(value), 'Easy must be between 0 and 50 and must be a number.') ),
    medium: pipe(string(), trim(), minLength(1, 'This field is required.'), check((value) => !value || /^(?:0|[1-9]|[1-4]\d|50)(\.\d+)?$/.test(value), 'Medium must be between 0 and 50 and must be a number.') ),
    hard: pipe(string(), trim(), minLength(1, 'This field is required.'), check((value) => !value || /^(?:0|[1-9]|[1-4]\d|50)(\.\d+)?$/.test(value), 'Hard must be between 0 and 50 and must be a number.') ),
    questionRandom: optional(boolean()),
    optionRandom: optional(boolean()),
  }
);



const AddEditExamSetsDialog = ({ open, examSetId, handleClose, updateExamSetsList }: AddQPDialogProps) => {

  // States
  const [examSetData, setExamSetData] = useState<AddQPDialogProps['data']>(initialData)
  const [loading, setLoading] = useState(false);
  const [sscData, setSscUsers] = useState<SSCType[]>([])
  const [qpData, setQPData] = useState<QPType[]>([]);
  const [changedMode, setMode] = useState<string>('');
  const [theoryQuestions, setTheoryQuestions] = useState<questions[]>([]);
  const [easyQuestions, setEasyQuestions] = useState<questions[]>([]);
  const [mediumQuestions, setMediumQuestions] = useState<questions[]>([]);
  const [hardQuestions, setHardQuestions] = useState<questions[]>([]);
  const [selectedQuestions, setSelectedQuestions] = useState([]);
  const [selectedQuestion, setSelectedQuestion] = useState<{ [key: string]: boolean }>({});

  // const [easyCount, setEasyCount] = useState('');
  // const [mediumCount, setMediumCount] = useState('');
  // const [hardCount, setHardCount] = useState('');

  const [totalTheoryMarks, setTotalTheoryMarks] = useState(0);
  const [sumOfSelectedQuestionsMarks, setSumOfSelectedQuestionsMarks] = useState(0);
  const [isAutoDisabled, setIsAutoDisabled] = useState(false);
  const [autoPreview, setAutoPreview] = useState<AutoExamSetResult | null>(null);
  const [autoPreviewError, setAutoPreviewError] = useState('');
  const [isGeneratingPreview, setIsGeneratingPreview] = useState(false);

  const getSSCData = async (): Promise<SSCType[]> => {
    // Vars
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/sectorskills`)

    if (!res.ok) {
      throw new Error('Failed to fetch sector skills council')
    }

    const userData = await res.json();

    setSscUsers(userData);

    return userData;
  }

  const getExamSetData = async (id: number, sscList: SSCType[] = sscData) => {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/exam-sets/${id}`)

    if(!res.ok){
      throw new Error('Failed to fetch Exam Set data')
    }

    const examSet = await res.json();

    if(examSet){

      try {
        await fetchAllData(examSet.ssc_id, examSet.qp_id, sscList);
      } catch {}

      if (examSet.qp?.total_theory_marks) {
        setTotalTheoryMarks(Number(examSet.qp.total_theory_marks));
      }

      setExamSetData({
        sscId: examSet?.ssc_id ? examSet?.ssc_id.toString() : '',
        qpId: examSet?.qp_id ? examSet?.qp_id.toString() : '',
        setName: examSet.set_name,
        mode: examSet.mode,
        totalQuestions: examSet.total_questions,
        status: examSet.status,
        examDuration: examSet.exam_duration.toString(),
        qbConsultation: examSet.qb_consultation || 'None',
        easy: examSet.question_levels && examSet.question_levels.E ? examSet.question_levels.E.toString() : '0',
        medium: examSet.question_levels && examSet.question_levels.M ? examSet.question_levels.M.toString() : '1',
        hard: examSet.question_levels && examSet.question_levels.H ? examSet.question_levels.H.toString() : '0',
        questionRandom: examSet.question_random === 1,
        optionRandom: examSet.option_random === 1,
      })
      setMode(examSet.mode);

      // setEasyCount(examSet.question_levels && examSet.question_levels.E ? examSet.question_levels.E.toString() : 0)
      // setMediumCount(examSet.question_levels && examSet.question_levels.M ? examSet.question_levels.M.toString() : 0)
      // setHardCount(examSet.question_levels && examSet.question_levels.H ? examSet.question_levels.H.toString() : 0)

      if (examSet.exam_sets_questions.length > 0) {

        const newSelectedQuestion: { [key: string]: boolean } = {};

        examSet.exam_sets_questions.forEach((question: any) => {

          const questionId = question.question_id.toString();

          newSelectedQuestion[questionId] = true; // Mark each question ID as true
        });

        setSelectedQuestion(newSelectedQuestion);
      }

      const autoQuestions: AutoExamSetQuestion[] = examSet.exam_sets_questions
        .filter((row: any) => row.questions)
        .map((row: any) => ({
          id: row.questions.id,
          question: row.questions.question,
          marks: Number(row.questions.marks),
          question_level: row.questions.question_level,
          pc: (row.questions.pc_questions || []).map((pcRow: any) => pcRow.pc)
        }))

      const autoCounts = { E: 0, M: 0, H: 0 }

      autoQuestions.forEach(question => {
        if (question.question_level === 'E') autoCounts.E += 1
        if (question.question_level === 'M') autoCounts.M += 1
        if (question.question_level === 'H') autoCounts.H += 1
      })

      if (examSet.mode === 'Auto' && autoQuestions.length > 0) {
        setAutoPreview({
          questions: autoQuestions,
          targetMarks: Number(examSet.qp?.total_theory_marks || 0),
          totalMarks: autoQuestions.reduce((sum, question) => sum + question.marks, 0),
          counts: autoCounts
        })
      } else {
        setAutoPreview(null)
      }

      setAutoPreviewError('')
    }
  }

  const fetchAllData = async (sscId: number, qpId: number, sscList: SSCType[] = sscData) => {
    const selectedSSC = sscList.find(ssc => ssc.id === sscId);

    if (selectedSSC) {

      setQPData(removeDuplicates(selectedSSC.qualification_packs || [], 'id'));

      const selectedQP = selectedSSC.qualification_packs.find(qp => qp.id === qpId);


      if (selectedQP) {
        console.log('selectedQP?.total_theory_marks: ', selectedQP?.total_theory_marks);

        setTotalTheoryMarks(Number(selectedQP.total_theory_marks));

        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/questions?qpId=${qpId}`);

        if(!res.ok){
          throw new Error('Failed to fetch Theory question data')
        }

        const theory:questions[] = await res.json();

        const easyQuestions = theory.filter(q => q.question_level === 'E');
        const mediumQuestions = theory.filter(q => q.question_level === 'M');
        const hardQuestions = theory.filter(q => q.question_level === 'H');

        setEasyQuestions(easyQuestions);
        setMediumQuestions(mediumQuestions);
        setHardQuestions(hardQuestions);

        setTheoryQuestions(theory);

      } else {

        setTotalTheoryMarks(0);

        setEasyQuestions([]);
        setMediumQuestions([]);
        setHardQuestions([]);
        setTheoryQuestions([]);
      }
    } else {
      setQPData([]);
    }
  }

  useEffect(() => {
    getSSCData();
  }, []);



  useEffect(() => {
    const loadExamSet = async () => {
      try {
        if (open && examSetId) {
          let sscList = sscData

          try {
            sscList = await getSSCData()
          } catch {}

          await getExamSetData(examSetId, sscList)
        } else if (open && !examSetId) {
          setAutoPreview(null)
          setAutoPreviewError('')
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Failed to fetch Exam Set data', {
          hideProgressBar: false
        })
      }
    }

    loadExamSet()
  }, [open, examSetId])

  const handleSSCChange = async (ssc: string) => {

    resetField("qpId", {defaultValue: ""})
    resetField("mode", {defaultValue: ""})
    setMode('');

    // Clear previously selected questions when SSC changes
    setSelectedQuestions([]);
    setSelectedQuestion({});
    setSumOfSelectedQuestionsMarks(0);
    setAutoPreview(null);
    setAutoPreviewError('');

    setQPData([]);

    const sscId = Number(ssc);

    const selectedSSC = sscData.find(ssc => ssc.id === sscId);

    if (selectedSSC) {
      setQPData(removeDuplicates(selectedSSC.qualification_packs || [], 'id'));
    } else {
      setQPData([]);
    }
  };

  // Function to handle QP change
  const handleQPChange = async (qp: string) => {

    // Clear previously selected questions when QP changes
    setSelectedQuestions([]);
    setSelectedQuestion({});
    setSumOfSelectedQuestionsMarks(0);
    setAutoPreview(null);
    setAutoPreviewError('');

    const qpId = Number(qp);

    // const selectedSSC = sscData.find(ssc => ssc.id === Number(getValues("sscId")));
    const selectedQP = qpData.find(qp => qp.id === qpId);

    console.log('total marks: ', selectedQP?.total_theory_marks);

    if(selectedQP){
      setTotalTheoryMarks(Number(selectedQP.total_theory_marks));
    }else {
      setTotalTheoryMarks(0);
    }

    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/questions?qpId=${qpId}`);

    if(!res.ok){
      throw new Error('Failed to fetch Theory question data')
    }

    const theory: questions[] = await res.json();

    const easyQuestions = theory.filter(q => q.question_level === 'E');
    const mediumQuestions = theory.filter(q => q.question_level === 'M');
    const hardQuestions = theory.filter(q => q.question_level === 'H');

    setEasyQuestions(easyQuestions);
    setMediumQuestions(mediumQuestions);
    setHardQuestions(hardQuestions);

    setTheoryQuestions(theory);

  };

  // Hooks
  const {
    control,
    reset,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    getValues,
    resetField,
    watch,
    formState: { errors },
  } = useForm<AddQPDialogData>({
    resolver: valibotResolver(schema),
    values: {
      sscId: examSetData?.sscId || '',
      qpId: examSetData?.qpId || '',
      setName: examSetData?.setName || '',
      mode: examSetData?.mode || '',
      totalQuestions: examSetData?.totalQuestions.toString() || '',
      status: examSetData?.status.toString() || '',
      examDuration: examSetData?.examDuration || '',
      easy: examSetData?.easy || '0',
      medium: examSetData?.medium || '0',
      hard: examSetData?.hard || '0',
      questionRandom: examSetData?.questionRandom,
      optionRandom: examSetData?.optionRandom,
    }
  })

  // useEffect(() => {

  //   if(changedMode === 'Auto'){

  //     const totalCounts = Number(easyCount || 0) + Number(mediumCount || 0) + Number(hardCount || 0);
  //     const totalQuestions = Number(getValues("totalQuestions")) || 0;

  //     const isEqual = totalCounts === totalQuestions;

  //     isEqual ? clearErrors(['easy', 'medium', 'hard']) : (setError('easy', {type: 'custom', message: 'The sum of Easy, Medium, and Hard questions must equal Total Questions.'}), setValue('easy', ''), setValue('medium', ''), setValue('hard', ''), setError('medium', {type: 'custom', message: 'The sum of Easy, Medium, and Hard questions must equal Total Questions.'}), setError('hard', {type: 'custom', message: 'The sum of Easy, Medium, and Hard questions must equal Total Questions.'}))
  //   }else{
  //     clearErrors(['easy', 'medium', 'hard']);
  //     setValue('easy', '0');
  //     setValue('medium', '0');
  //     setValue('hard', '0');
  //   }

  // }, [changedMode, easyCount, mediumCount, hardCount, getValues]);

  // const easy = watch('easy');
  // const medium = watch('medium');
  // const hard = watch('hard');
  // const totalQuestions = watch('totalQuestions');

  // useEffect(() => {
  //   if (changedMode === 'Auto') {
  //     clearErrors(['totalQuestions']);
  //     const totalEasy = Number(easy || 0);
  //     const totalMedium = Number(medium || 0);
  //     const totalHard = Number(hard || 0);
  //     const total = Number(totalQuestions || 0);

  //     if (total === 0) {
  //       clearErrors(['easy', 'medium', 'hard']);

  //       return;
  //     }

  //     const sum = totalEasy + totalMedium + totalHard;

  //     if (sum === total) {
  //       clearErrors(['easy', 'medium', 'hard']);
  //       setIsAutoDisabled(false);
  //     } else {
  //       const message = 'The sum of Easy, Medium, and Hard must equal Total Questions.';

  //       setError('easy', { type: 'manual', message });
  //       setError('medium', { type: 'manual', message });
  //       setError('hard', { type: 'manual', message });
  //       setIsAutoDisabled(true);
  //     }
  //   } else {
  //     clearErrors(['easy', 'medium', 'hard']);
  //     setValue('easy', '0');
  //     setValue('medium', '0');
  //     setValue('hard', '0');
  //     setIsAutoDisabled(false);
  //   }
  // }, [changedMode, easy, medium, hard, totalQuestions]);

  // useEffect(() => {

  //   if(easy && easyQuestions && Number(easy) > easyQuestions.length){
  //     setError('easy', { type: 'manual', message: 'Available question are ' + easyQuestions.length})
  //   }

  // }, [easyQuestions, easy])

  // useEffect(() => {

  //   if(medium && mediumQuestions && Number(medium) > mediumQuestions.length){
  //     setError('medium', { type: 'manual', message: 'Available question are ' + mediumQuestions.length})
  //   }

  // }, [mediumQuestions, medium])

  // useEffect(() => {

  //   if(hard && hardQuestions && Number(hard) > hardQuestions.length){
  //     setError('hard', { type: 'manual', message: 'Available question are ' + hardQuestions.length})
  //   }

  // }, [hardQuestions, hard])

  const easy = watch('easy');
  const medium = watch('medium');
  const hard = watch('hard');
  const totalQuestions = watch('totalQuestions');

  useEffect(() => {
    const totalEasy = Number(easy || 0);
    const totalMedium = Number(medium || 0);
    const totalHard = Number(hard || 0);
    const total = Number(totalQuestions || 0);

    // Clear all previous errors first
    clearErrors(['easy', 'medium', 'hard', 'totalQuestions']);

    if (changedMode === 'Auto') {
      if (total === 0) {
        setIsAutoDisabled(false);

        return;
      }

      let hasError = false;

      // Check category limits
      if (easyQuestions && totalEasy > easyQuestions.length) {
        setError('easy', {
          type: 'manual',
          message: `Available questions are ${easyQuestions.length}`,
        });
        hasError = true;
      }

      if (mediumQuestions && totalMedium > mediumQuestions.length) {
        setError('medium', {
          type: 'manual',
          message: `Available questions are ${mediumQuestions.length}`,
        });
        hasError = true;
      }

      if (hardQuestions && totalHard > hardQuestions.length) {
        setError('hard', {
          type: 'manual',
          message: `Available questions are ${hardQuestions.length}`,
        });
        hasError = true;
      }

      // Check sum of questions
      const sum = totalEasy + totalMedium + totalHard;

      if (sum !== total) {
        const message = 'The sum of Easy, Medium, and Hard must equal Total Questions.';

        setError('easy', { type: 'manual', message });
        setError('medium', { type: 'manual', message });
        setError('hard', { type: 'manual', message });
        hasError = true;
      }

      setIsAutoDisabled(hasError);
    } else {
      // Manual mode: reset values
      setValue('easy', '0');
      setValue('medium', '0');
      setValue('hard', '0');
      setIsAutoDisabled(false);
    }
  }, [
    changedMode,
    easy,
    medium,
    hard,
    totalQuestions,
    easyQuestions,
    mediumQuestions,
    hardQuestions,
  ]);


  useEffect(() => {
    if (changedMode !== 'Manual') {
      clearErrors(['totalQuestions']);

      return;
    }

    if(totalTheoryMarks && sumOfSelectedQuestionsMarks){

      const isEqual = totalTheoryMarks === sumOfSelectedQuestionsMarks;

      if(isEqual){
        clearErrors(['totalQuestions']);
      } else {
        setError('totalQuestions', {type: 'custom', message: 'The sum of selected questions marks must equal to Total Theory Marks.'});
      }

    }
  }, [changedMode, totalTheoryMarks, sumOfSelectedQuestionsMarks])

  const handleGenerateAutoPreview = async () => {
    const values = getValues()

    setAutoPreviewError('')

    if (!values.sscId || !values.qpId) {
      setAutoPreviewError('Please select SSC and Qualification Pack.')

      return
    }

    if (isAutoDisabled) {
      setAutoPreviewError('Please correct the Easy, Medium and Hard question counts.')

      return
    }

    setIsGeneratingPreview(true)

    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/exam-sets/auto/preview`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          sscId: Number(values.sscId),
          qpId: Number(values.qpId),
          totalQuestions: Number(values.totalQuestions),
          easy: Number(values.easy || 0),
          medium: Number(values.medium || 0),
          hard: Number(values.hard || 0)
        })
      })

      const result = await res.json()

      if (!res.ok) {
        throw new Error(result.message || 'Failed to generate auto exam set preview.')
      }

      setAutoPreview(result)
      setTotalTheoryMarks(Number(result.targetMarks || 0))

      if (Number(result.totalMarks) !== Number(result.targetMarks)) {
        setAutoPreviewError('Selected questions marks do not match the Total Theory Marks.')

        return
      }

      toast.success('Auto exam set preview generated successfully!', {
        hideProgressBar: false
      })
    } catch (error) {
      setAutoPreview(null)
      setAutoPreviewError(error instanceof Error ? error.message : 'Failed to generate auto exam set preview.')

      toast.error(error instanceof Error ? error.message : 'Failed to generate auto exam set preview.', {
        hideProgressBar: false
      })
    } finally {
      setIsGeneratingPreview(false)
    }
  }

  const onSubmit: SubmitHandler<AddQPDialogData> = async (data: AddQPDialogData) => {
    // e.preventDefault();

    if (changedMode === 'Auto' && !autoPreview) {
      toast.error('Please generate an Auto exam set preview before submitting.', {
        hideProgressBar: false
      })

      return
    }

    setLoading(true)

    data.selectedQuestions = changedMode === 'Auto'
      ? autoPreview?.questions.map(question => question.id) || []
      : selectedQuestions;

    try {
      const res = await fetch(
        examSetId
          ? `${process.env.NEXT_PUBLIC_API_URL}/exam-sets/${examSetId}`
          : `${process.env.NEXT_PUBLIC_API_URL}/exam-sets`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(data)
        }
      )

      const result = await res.json().catch(() => null)

      if (!res.ok) {
        throw new Error(
          result?.message ||
          (examSetId ? 'Exam Set not updated. Something went wrong here!' : 'Something went wrong!')
        )
      }

      toast.success(
        examSetId ? 'Exam Set is updated successfully!' : 'New Exam Set created successfully!',
        {
          hideProgressBar: false
        }
      )
      updateExamSetsList()
      handleReset()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Something went wrong!', {
        hideProgressBar: false
      })
    } finally {
      setLoading(false)
    }
  }

  const handleReset = () => {
    setMode('');
    resetField("qpId", {defaultValue: ""})
    reset();
    setExamSetData(initialData);

    setSelectedQuestions([]);
    setSelectedQuestion({});
    setSumOfSelectedQuestionsMarks(0);
    setAutoPreview(null);
    setAutoPreviewError('');

    setQPData([]);

    handleClose();

  }

  const totQuestions = useWatch({control, name: 'totalQuestions'});

  useEffect(() => {
    const max = theoryQuestions.length;
    const num = Number(totQuestions);

    if (!totQuestions) return;

    if (!Number.isInteger(num) || num < 1) {
      setError('totalQuestions', {
        type: 'custom',
        message: 'Total Questions must be greater than 0',
      });
    } else if (num > max) {
      setError('totalQuestions', {
        type: 'custom',
        message: `Total Questions cannot exceed available questions (${max})`,
      });
    } else {
      clearErrors('totalQuestions');
    }
  }, [totQuestions, theoryQuestions.length]);

  const isDisabled = !changedMode || (
    changedMode === 'Manual' &&
    (selectedQuestions.length !== Number(totQuestions) || totalTheoryMarks !== sumOfSelectedQuestionsMarks)
  ) || (
    changedMode === 'Auto' &&
    (
      !autoPreview ||
      autoPreview.questions.length !== Number(totQuestions) ||
      autoPreview.totalMarks !== autoPreview.targetMarks
    )
  );

  return (
    <Dialog
      fullWidth
      open={open}
      onClose={handleReset}
      maxWidth='md'
      scroll='body'
      sx={{ '& .MuiDialog-paper': { overflow: 'visible' } }}
    >
      <DialogCloseButton onClick={handleReset} disableRipple>
        <i className='tabler-x' />
      </DialogCloseButton>
      <DialogTitle variant='h4' className='flex gap-2 flex-col text-center sm:pbs-16 sm:pbe-6 sm:pli-16'>
        {examSetId ? 'Edit Exam Set' : 'Add Exam Set'}
      </DialogTitle>
      <form onSubmit={handleSubmit(onSubmit)}>
        <DialogContent className='overflow-visible pbs-0 sm:pli-16'>
          <Grid container spacing={5}>
            <Grid item xs={12} sm={6}>
              <Controller
                control={control}
                name='sscId'
                rules={{ required: true }}
                render={({ field }) => (
                  <CustomTextField select required={true} fullWidth label='SSC' id='select-ssc'
                    SelectProps={{  }}
                    {...field}
                    onChange={(e) => {
                      field.onChange(e); // Ensure the field value gets updated in the form state
                      handleSSCChange(e.target.value); // Call your custom onChange handler
                    }}
                    {...(errors.sscId && { error: true, helperText: errors.sscId.message })}
                  >
                    <MenuItem value=''>Select SSC</MenuItem>
                    {sscData && sscData.length > 0 ? (
                      sscData.map((ssc) =>(
                        <MenuItem key={ssc.id.toString()} value={ssc.id.toString()}>{ssc.ssc_name}</MenuItem>
                      ))
                    ) : (
                      <MenuItem disabled>No SSC found</MenuItem>
                    ) }
                  </CustomTextField>
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                control={control}
                name='qpId'
                rules={{ required: true }}
                render={({ field }) => (
                  <CustomTextField
                    select
                    fullWidth
                    id='select-qp'
                    label='Qualification Pack'
                    required={true}
                    {...field}
                    onChange={(e) => { field.onChange(e); handleQPChange(e.target.value)}}
                    {...(errors.qpId && { error: true, helperText: errors.qpId.message })}
                  >
                    <MenuItem value=''>Select Qualification Pack</MenuItem>
                    {qpData.length > 0 ? (
                      qpData.map((qualificationPack) => (
                        <MenuItem key={qualificationPack.id.toString()} value={qualificationPack.id.toString()}>
                          {qualificationPack.qualification_pack_name}
                        </MenuItem>
                      ))
                    ) : (
                      <MenuItem disabled>No Qualification pack found</MenuItem>
                    )}
                  </CustomTextField>
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                control={control}
                name='setName'
                rules={{ required: true }}
                render={({ field }) => (
                  <CustomTextField
                    multiline
                    fullWidth
                    required={true}
                    {...field}
                    {...(errors.setName && { error: true, helperText: errors.setName.message })}
                    label='Set Name'
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                control={control}
                name='totalQuestions'
                rules={{ required: true }}
                render={({ field }) => (
                  <CustomTextField
                    multiline
                    fullWidth
                    required={true}
                    {...field}
                    onChange={(e) => {
                      field.onChange(e)
                      setAutoPreview(null)
                      setAutoPreviewError('')
                    }}
                    {...(errors.totalQuestions && { error: true, helperText: errors.totalQuestions.message })}
                    label='Total Questions'
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                control={control}
                name='mode'
                rules={{ required: true }}
                render={({ field }) => {
                  return (
                    <CustomTextField
                      select
                      fullWidth
                      id='select-qp'
                      label='Mode'
                      required={true}
                      disabled={ !( getValues("qpId") && Number(totQuestions) > 0 && Number(totQuestions) <= theoryQuestions.length )}
                      {...field}
                      onChange={(e) => {
                        field.onChange(e)
                        setMode(e.target.value)
                        setAutoPreview(null)
                        setAutoPreviewError('')
                      }}
                      {...(errors.mode && { error: true, helperText: errors.mode.message })}
                    >
                      <MenuItem value='Auto'>Auto</MenuItem>
                      <MenuItem value='Manual'>Manual</MenuItem>
                    </CustomTextField>
                  )}
                }
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                control={control}
                name='status'
                rules={{ required: true }}
                render={({ field }) => (
                  <CustomTextField
                    select
                    fullWidth
                    id='select-status'
                    label='Status'
                    required={true}
                    {...field}
                    onChange={(e) => { field.onChange(e); }}
                    {...(errors.status && { error: true, helperText: errors.status.message })}
                  >
                    <MenuItem value='1'>Publish</MenuItem>
                    <MenuItem value='0'>Unpublish</MenuItem>
                  </CustomTextField>
                )}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Controller
                control={control}
                name='qbConsultation'
                rules={{ required: true }}
                render={({ field }) => (
                  <CustomTextField
                    select
                    fullWidth
                    id='select-qb-consultation'
                    label='QB Consultation'
                    {...field}
                    onChange={(e) => { field.onChange(e); }}
                    {...(errors.qbConsultation && { error: true, helperText: errors.qbConsultation.message })}
                  >
                    <MenuItem value='None'>None</MenuItem>
                    <MenuItem value='AB'>AB</MenuItem>
                    <MenuItem value='Industry'>Industry</MenuItem>
                  </CustomTextField>
                )}
              />
            </Grid>

            {/* <Grid item xs={12} sm={6}>
              <Controller
                control={control}
                name='examDuration'
                rules={{ required: true }}
                render={({ field }) => (
                  <CustomTextField
                    select
                    fullWidth
                    id='select-duration'
                    label='Exam Duration'
                    required={true}
                    {...field}
                    onChange={(e) => { field.onChange(e); }}
                    {...(errors.examDuration && { error: true, helperText: errors.examDuration.message })}
                  >
                    {Object.entries(ExamDurations).map(([duration, label]) => (
                      <MenuItem key={duration} value={duration}>
                        {label}
                      </MenuItem>
                    ))}
                  </CustomTextField>
                )}
              />
            </Grid> */}

            <Grid item xs={12} sm={6}>
              <Controller
                control={control}
                name="examDuration"
                rules={{
                  required: true,
                }}
                render={({ field }) => (
                  <CustomTextField
                    {...field}
                    fullWidth
                    id="exam-duration"
                    label="Exam Duration (in minutes)"
                    required
                    inputProps={{ min: 1 }}
                    error={!!errors.examDuration}
                    helperText={errors.examDuration?.message}
                  />
                )}
              />
            </Grid>
            {changedMode === 'Auto'  &&
              <>
                <Grid item xs={12} sm={4}>
                  <Controller
                    control={control}
                    name='easy'
                    rules={{ required: true }}
                    render={({ field }) => (
                      <CustomTextField
                        multiline
                        fullWidth
                        required={true}
                        {...field}
                        onChange={(e) => {
                          field.onChange(e)
                          setAutoPreview(null)
                          setAutoPreviewError('')
                        }}

                        // onChange={e => { field.onChange(e); Number(e.target.value) > easyQuestions.length ? (setValue('easy', '0'), setEasyCount('0')) : setEasyCount(e.target.value) }}

                        {...(errors.easy && { error: true, helperText: errors.easy.message })}
                        label={`Easy (Available ${easyQuestions.length})`}
                        placeholder='0'
                      />
                    )}
                  />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Controller
                    control={control}
                    name='medium'
                    rules={{ required: true }}
                    render={({ field }) => (
                      <CustomTextField
                        multiline
                        fullWidth
                        required={true}
                        {...field}
                        onChange={(e) => {
                          field.onChange(e)
                          setAutoPreview(null)
                          setAutoPreviewError('')
                        }}

                        // onChange={e => { field.onChange(e); Number(e.target.value) > mediumQuestions.length ? (setValue('medium', '0'), setMediumCount('0')) : setMediumCount(e.target.value) }}

                        {...(errors.medium && { error: true, helperText: errors.medium.message })}
                        label={`Medium (Available ${mediumQuestions.length})`}
                        placeholder='0'
                      />
                    )}
                  />
                </Grid>
                <Grid item xs={12} sm={4}>
                  <Controller
                    control={control}
                    name='hard'
                    rules={{ required: true }}
                    render={({ field }) => (
                      <CustomTextField
                        multiline
                        fullWidth
                        required={true}
                        {...field}
                        onChange={(e) => {
                          field.onChange(e)
                          setAutoPreview(null)
                          setAutoPreviewError('')
                        }}

                        // onChange={e => { field.onChange(e); Number(e.target.value) > hardQuestions.length ? (setValue('hard', '0'), setHardCount('0')) : setHardCount(e.target.value)}}

                        {...(errors.hard && { error: true, helperText: errors.hard.message })}
                        label={`Hard (Available ${hardQuestions.length})`}
                        placeholder='0'
                      />
                    )}
                  />
                </Grid>
              </>
            }
            {changedMode === 'Auto' &&
              <Grid item xs={12}>
                <div className='flex flex-col gap-4'>
                  <div className='flex flex-wrap items-center gap-3'>
                    <Button
                      type='button'
                      variant='contained'
                      onClick={handleGenerateAutoPreview}
                      disabled={isGeneratingPreview || isAutoDisabled || !getValues('sscId') || !getValues('qpId') || Number(getValues('totalQuestions') || 0) <= 0}
                      startIcon={isGeneratingPreview ? <CircularProgress size={18} color='inherit' /> : <i className='tabler-refresh' />}
                    >
                      {autoPreview ? 'Regenerate Auto Preview' : 'Generate Auto Preview'}
                    </Button>
                    {autoPreviewError && <Typography color='error'>{autoPreviewError}</Typography>}
                  </div>
                  {autoPreview && (
                    <>
                      <div className='flex flex-wrap gap-4'>
                        <Typography color='primary'>Target Marks {autoPreview.targetMarks}</Typography>
                        <Typography color={autoPreview.totalMarks === autoPreview.targetMarks ? 'success' : 'error'}>
                          Selected Marks {autoPreview.totalMarks}
                        </Typography>
                        <Typography>
                          Easy {autoPreview.counts.E} | Medium {autoPreview.counts.M} | Hard {autoPreview.counts.H}
                        </Typography>
                      </div>
                      <AutoExamSetPreviewTable questions={autoPreview.questions} />
                    </>
                  )}
                </div>
              </Grid>
            }
            <Grid item xs={12}>
              <div className="flex flex-wrap">
                <FormControl error={Boolean(errors.questionRandom)}>
                  <Controller
                    name='questionRandom'
                    control={control}
                    rules={{ required: true }}
                    render={({ field }) => (
                      <FormControlLabel control={<Checkbox {...field} checked={field.value} />} label='Questions Random' />
                    )}
                  />
                  {errors.questionRandom && <FormHelperText error>This field is required.</FormHelperText>}
                </FormControl>
                <FormControl error={Boolean(errors.optionRandom)}>
                  <Controller
                    name='optionRandom'
                    control={control}
                    rules={{ required: true }}
                    render={({ field }) => (
                      <FormControlLabel control={<Checkbox {...field} checked={field.value} />} label='Option Random' />
                    )}
                  />
                  {errors.optionRandom && <FormHelperText error>This field is required.</FormHelperText>}
                </FormControl>
              </div>
            </Grid>
            {getValues('qpId') !== '' && <>
              <Grid item xs={12}>
                <Typography color={theoryQuestions.length > 0 ? "primary" : "error"}>
                  Available Questions {theoryQuestions.length}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Typography color={totalTheoryMarks > 0 ? "primary" : "error"}>
                  Total Theory Marks {totalTheoryMarks}
                </Typography>
              </Grid>
              {changedMode === 'Manual' &&
              <Grid item xs={12} sm={6}>
                <Typography color={sumOfSelectedQuestionsMarks > 0 ? "primary" : "error"}>
                  Total Selected Questions Marks {sumOfSelectedQuestionsMarks}
                </Typography>
              </Grid>
              }
              </>
            }
            {changedMode === 'Manual' &&
              <Grid item xs={12}>
                <TheoryQuestionListTable setSumOfSelectedQuestionsMarks={setSumOfSelectedQuestionsMarks} tableData={theoryQuestions} selectedQuestion={selectedQuestion} setSelectedQuestions={setSelectedQuestions} />
              </Grid>
            }
          </Grid>
        </DialogContent>
        <DialogActions className='justify-center pbs-0 sm:pbe-16 sm:pli-16'>
          <Button variant='contained' type='submit' disabled={loading || isDisabled || isAutoDisabled}>
            {loading && <CircularProgress size={20} color='inherit' />}
            Submit
          </Button>
          <Button variant='tonal' color='secondary' type='reset' onClick={handleReset}>
            Cancel
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

export default AddEditExamSetsDialog
