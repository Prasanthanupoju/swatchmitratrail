import React, { useEffect, useRef, useState } from 'react';
import * as tf from '@tensorflow/tfjs';
import * as tmImage from '@teachablemachine/image';

const MODEL_URL = '/model/model.json';
const METADATA_URL = '/model/metadata.json';

export default function ScannerAI() {
	const videoRef = useRef(null);
	const streamRef = useRef(null);
	const modelRef = useRef(null);
	const [isModelLoading, setIsModelLoading] = useState(true);
	const [isCameraOn, setIsCameraOn] = useState(false);
	const [prediction, setPrediction] = useState(null);
	const [errorMessage, setErrorMessage] = useState('');
	const [isCaptureDone, setIsCaptureDone] = useState(false);
	const [capturedImage, setCapturedImage] = useState(null);

	useEffect(() => {
		let isMounted = true;

		(async () => {
			try {
				// Ensure TF is ready (tmImage.load will also initialize under the hood)
				await tf.ready();
				const model = await tmImage.load(MODEL_URL, METADATA_URL);
				if (isMounted) {
					modelRef.current = model;
					setIsModelLoading(false);
				}
			} catch (err) {
				console.error(err);
				if (isMounted) setErrorMessage('Failed to load model.');
			}
		})();

		return () => {
			isMounted = false;
			// Stop camera tracks on unmount
			if (streamRef.current) {
				streamRef.current.getTracks().forEach((t) => t.stop());
				streamRef.current = null;
			}
		};
	}, []);

	const startCamera = async () => {
		setErrorMessage('');
		try {
			const stream = await navigator.mediaDevices.getUserMedia({
				video: { facingMode: 'environment' },
				audio: false,
			});
			streamRef.current = stream;
			if (videoRef.current) {
				videoRef.current.srcObject = stream;
				await videoRef.current.play();
				setIsCameraOn(true);
			}
		} catch (err) {
			console.error(err);
			setErrorMessage('Unable to access camera.');
		}
	};

	const captureAndPredict = async () => {
		setErrorMessage('');
		setPrediction(null);
		if (!modelRef.current) {
			setErrorMessage('Model not loaded yet.');
			return;
		}
		if (!videoRef.current) {
			setErrorMessage('Video not ready.');
			return;
		}
		if (isCaptureDone) {
			setErrorMessage('Already captured! Click Done to capture again.');
			return;
		}
		try {
			const video = videoRef.current;
			const offscreen = document.createElement('canvas');
			offscreen.width = video.videoWidth || 224;
			offscreen.height = video.videoHeight || 224;
			const ctx = offscreen.getContext('2d');
			ctx.drawImage(video, 0, 0, offscreen.width, offscreen.height);
			
			// Store the captured image
			setCapturedImage(offscreen.toDataURL());
			
			const predictions = await modelRef.current.predict(offscreen);
			if (predictions && predictions.length > 0) {
				const top = [...predictions].sort((a, b) => b.probability - a.probability)[0];
				
				// Check if the prediction is one of the 2 trained models
				// You'll need to replace these with your actual model class names
				// const validClasses = ['Class 1', 'Class 2']; // Replace with your actual class names
				const validClasses = ['prasanth', 'mouse']; // Replace with actual names
				
				if (validClasses.includes(top.className)) {
					setPrediction({ label: top.className, confidence: top.probability });
				} else {
					setPrediction({ label: 'Not valid!', confidence: 0 });
				}
			}
			setIsCaptureDone(true);
		} catch (err) {
			console.error(err);
			setErrorMessage('Prediction failed.');
		}
	};

	const resetCapture = () => {
		setIsCaptureDone(false);
		setPrediction(null);
		setCapturedImage(null);
		setErrorMessage('');
	};

	return (
		<div className="min-h-screen bg-white flex items-center justify-center p-4">
			<div className="w-full max-w-md flex flex-col items-center text-center space-y-6">
				<h1 className="text-2xl sm:text-3xl font-semibold text-gray-900">SwachhMitra Smart Scanner</h1>
				<div className="w-full space-y-3">
					<button
						onClick={startCamera}
						disabled={isCameraOn || isModelLoading}
						className={`w-full py-3 rounded-md text-white font-medium transition ${
							isCameraOn || isModelLoading ? 'bg-gray-400 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700'
						}`}
					>
						{isModelLoading ? 'Loading Model…' : isCameraOn ? 'Camera Ready' : 'Start Camera'}
					</button>
					<div className="relative w-full overflow-hidden rounded-md bg-black">
						<video
							ref={videoRef}
							className="w-full h-auto"
							playsInline
							muted
						/>
					</div>
					<button
						onClick={captureAndPredict}
						disabled={!isCameraOn || isModelLoading || isCaptureDone}
						className={`w-full py-3 rounded-md text-white font-medium transition ${
							!isCameraOn || isModelLoading || isCaptureDone ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'
						}`}
					>
						{isCaptureDone ? 'Already Captured' : 'Capture & Predict'}
					</button>
					
					{isCaptureDone && (
						<button
							onClick={resetCapture}
							className="w-full py-3 rounded-md text-white font-medium bg-green-600 hover:bg-green-700 transition"
						>
							Done - Capture Again
						</button>
					)}
				</div>

				{errorMessage ? (
					<div className="w-full text-sm text-red-600">{errorMessage}</div>
				) : null}

				<div className="w-full">
					<div className="border rounded-md p-4 text-left">
						<h2 className="font-medium text-gray-800 mb-2">Result</h2>
						{prediction ? (
							<div className="text-gray-900">
								<div className={`text-lg font-semibold ${prediction.label === 'Not valid!' ? 'text-red-600' : 'text-green-600'}`}>
									{prediction.label}
								</div>
								{prediction.label !== 'Not valid!' && (
									<div className="text-sm text-gray-600">
										Confidence: {(prediction.confidence * 100).toFixed(1)}%
									</div>
								)}
							</div>
						) : (
							<div className="text-gray-500 text-sm">No prediction yet.</div>
						)}
					</div>
				</div>
			</div>
		</div>
	);
}


