"use client";
import { Canvas } from "@react-three/fiber";
import { Component, type ReactNode } from "react";
class SceneBoundary extends Component<
	{ children: ReactNode },
	{ failed: boolean }
> {
	state = { failed: false };
	static getDerivedStateFromError() {
		return { failed: true };
	}
	render() {
		return this.state.failed ? (
			<p>Use the reserve meters to compare liquidity on this device.</p>
		) : (
			this.props.children
		);
	}
}
export default function ReserveScene({
	baseline,
	stress,
}: {
	baseline: number;
	stress: number;
}) {
	return (
		<SceneBoundary>
			<div aria-hidden="true" style={{ height: 180 }}>
				<Canvas
					frameloop="demand"
					dpr={[1, 1.5]}
					camera={{ position: [2.5, 1.8, 4], fov: 38 }}
				>
					<ambientLight intensity={1.6} />
					<directionalLight position={[2, 4, 3]} intensity={2.1} />
					{[baseline, stress].map((v, i) => (
						<mesh key={i} position={[i * 1.5 - 0.75, v - 0.8, 0]}>
							<boxGeometry args={[1, Math.max(0.005, 2 * v), 1]} />
							<meshStandardMaterial
								color={i ? "#beadc9" : "#a7c6ac"}
								roughness={0.42}
								metalness={0.12}
							/>
						</mesh>
					))}
				</Canvas>
			</div>
		</SceneBoundary>
	);
}
