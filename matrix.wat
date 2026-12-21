(module (memory (export "memory") 2)
(func (export "multiply") (param $n i32) (local $i i32)(local $k i32)(local $sum i32)(local $area i32)
(local.set $area (i32.mul (local.get $n)(local.get $n)))
(loop $outer
(local.set $sum (i32.const 0))(local.set $k (i32.const 0))
(loop $inner
(local.set $sum (i32.add (local.get $sum)(i32.mul
(i32.load (i32.mul (i32.const 4)(i32.add (i32.mul (i32.div_u (local.get $i)(local.get $n))(local.get $n))(local.get $k))))
(i32.load (i32.mul (i32.const 4)(i32.add (local.get $area)(i32.add (i32.mul (local.get $k)(local.get $n))(i32.rem_u (local.get $i)(local.get $n)))))))))
(br_if $inner (i32.lt_u (local.tee $k (i32.add (local.get $k)(i32.const 1)))(local.get $n))))
(i32.store (i32.mul (i32.const 4)(i32.add (i32.mul (i32.const 2)(local.get $area))(local.get $i)))(local.get $sum))
(br_if $outer (i32.lt_u (local.tee $i (i32.add (local.get $i)(i32.const 1)))(local.get $area))))))
